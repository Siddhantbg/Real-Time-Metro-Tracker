import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import express from 'express';
import { RouteModel } from '../models';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';
import stationsRouter from './stations';
import { sampleRoutes } from '../utils/seedData';

// Create test app
const app = express();
app.use(express.json());
app.use('/api/stations', stationsRouter);
app.use(notFoundHandler);
app.use(errorHandler);

describe('Stations API', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    // Start in-memory MongoDB
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    // Clear database and seed test data
    await RouteModel.deleteMany({});
    await RouteModel.insertMany(sampleRoutes);
  });

  describe('GET /api/stations/:routeId', () => {
    it('should return stations for a valid route', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/stations/${routeId}`)
        .expect(200);

      expect(response.body).toHaveProperty('routeId');
      expect(response.body).toHaveProperty('routeName');
      expect(response.body).toHaveProperty('city');
      expect(response.body).toHaveProperty('stations');
      expect(response.body).toHaveProperty('totalStations');
      
      expect(response.body.routeId).toBe(routeId);
      expect(Array.isArray(response.body.stations)).toBe(true);
      expect(response.body.stations.length).toBeGreaterThan(0);
      expect(response.body.totalStations).toBe(response.body.stations.length);
    });

    it('should return stations sorted by order', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/stations/${routeId}`)
        .expect(200);

      const stations = response.body.stations;
      for (let i = 1; i < stations.length; i++) {
        expect(stations[i].order).toBeGreaterThan(stations[i - 1].order);
      }
    });

    it('should include station metadata', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/stations/${routeId}`)
        .expect(200);

      const station = response.body.stations[0];
      expect(station).toHaveProperty('stationId');
      expect(station).toHaveProperty('name');
      expect(station).toHaveProperty('position');
      expect(station).toHaveProperty('order');
      expect(station).toHaveProperty('isTerminal');
      expect(station).toHaveProperty('nextStation');
      expect(station).toHaveProperty('previousStation');
      
      // Check position structure
      expect(station.position).toHaveProperty('latitude');
      expect(station.position).toHaveProperty('longitude');
      expect(typeof station.position.latitude).toBe('number');
      expect(typeof station.position.longitude).toBe('number');
    });

    it('should correctly identify terminal stations', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/stations/${routeId}`)
        .expect(200);

      const stations = response.body.stations;
      const firstStation = stations[0];
      const lastStation = stations[stations.length - 1];
      
      expect(firstStation.isTerminal).toBe(true);
      expect(lastStation.isTerminal).toBe(true);
      expect(firstStation.previousStation).toBeNull();
      expect(lastStation.nextStation).toBeNull();
      
      // Middle stations should not be terminal
      if (stations.length > 2) {
        const middleStation = stations[1];
        expect(middleStation.isTerminal).toBe(false);
        expect(middleStation.nextStation).toBeTruthy();
        expect(middleStation.previousStation).toBeTruthy();
      }
    });

    it('should return 404 for non-existent route', async () => {
      const response = await request(app)
        .get('/api/stations/non-existent-route')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.code).toBe('NOT_FOUND');
      expect(response.body.error).toContain('not found');
    });

    it('should validate route ID parameter', async () => {
      const response = await request(app)
        .get('/api/stations/')
        .expect(404); // Should hit not found handler
    });

    it('should handle empty route ID', async () => {
      const response = await request(app)
        .get('/api/stations/')
        .expect(404); // Should hit not found handler since no route ID provided

      expect(response.body).toHaveProperty('error');
      expect(response.body.code).toBe('NOT_FOUND');
    });
  });

  describe('Station ordering and relationships', () => {
    it('should maintain correct next/previous station relationships', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/stations/${routeId}`)
        .expect(200);

      const stations = response.body.stations;
      
      for (let i = 0; i < stations.length; i++) {
        const station = stations[i];
        
        if (i === 0) {
          // First station
          expect(station.previousStation).toBeNull();
          if (stations.length > 1) {
            expect(station.nextStation).toBe(stations[i + 1].stationId);
          }
        } else if (i === stations.length - 1) {
          // Last station
          expect(station.nextStation).toBeNull();
          expect(station.previousStation).toBe(stations[i - 1].stationId);
        } else {
          // Middle stations
          expect(station.previousStation).toBe(stations[i - 1].stationId);
          expect(station.nextStation).toBe(stations[i + 1].stationId);
        }
      }
    });

    it('should handle single station route', async () => {
      // Create a route with only one station for testing
      const singleStationRoute = {
        ...sampleRoutes[0],
        routeId: 'test-single-station',
        stations: [sampleRoutes[0].stations[0]],
        segments: []
      };
      
      await RouteModel.create(singleStationRoute);
      
      const response = await request(app)
        .get('/api/stations/test-single-station')
        .expect(200);

      const stations = response.body.stations;
      expect(stations).toHaveLength(1);
      expect(stations[0].isTerminal).toBe(true);
      expect(stations[0].nextStation).toBeNull();
      expect(stations[0].previousStation).toBeNull();
    });
  });

  describe('Error handling', () => {
    it('should handle database connection errors gracefully', async () => {
      // Temporarily close the connection to simulate error
      await mongoose.disconnect();
      
      const response = await request(app)
        .get(`/api/stations/${sampleRoutes[0].routeId}`)
        .expect(500);

      expect(response.body).toHaveProperty('error');
      
      // Reconnect for other tests
      const mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
    });

    it('should return proper error format', async () => {
      const response = await request(app)
        .get('/api/stations/non-existent')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body).toHaveProperty('code');
      expect(response.body).toHaveProperty('timestamp');
      expect(typeof response.body.timestamp).toBe('string');
    });
  });
});