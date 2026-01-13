import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import express from 'express';
import { RouteModel } from '../models';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';
import routesRouter from './routes';
import { sampleRoutes } from '../utils/seedData';

// Create test app
const app = express();
app.use(express.json());
app.use('/api/routes', routesRouter);
app.use(notFoundHandler);
app.use(errorHandler);

describe('Routes API', () => {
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

  describe('GET /api/routes', () => {
    it('should return all routes with pagination', async () => {
      const response = await request(app)
        .get('/api/routes')
        .expect(200);

      expect(response.body).toHaveProperty('routes');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.routes)).toBe(true);
      expect(response.body.routes.length).toBeGreaterThan(0);
      
      // Check route structure
      const route = response.body.routes[0];
      expect(route).toHaveProperty('routeId');
      expect(route).toHaveProperty('name');
      expect(route).toHaveProperty('city');
      expect(route).toHaveProperty('color');
      expect(route).toHaveProperty('stationCount');
      
      // Check pagination structure
      expect(response.body.pagination).toHaveProperty('currentPage');
      expect(response.body.pagination).toHaveProperty('totalPages');
      expect(response.body.pagination).toHaveProperty('totalCount');
      expect(response.body.pagination).toHaveProperty('hasNextPage');
      expect(response.body.pagination).toHaveProperty('hasPrevPage');
      expect(response.body.pagination).toHaveProperty('limit');
    });

    it('should filter routes by city', async () => {
      const response = await request(app)
        .get('/api/routes?city=Delhi')
        .expect(200);

      expect(response.body.routes).toHaveLength(1);
      expect(response.body.routes[0].city).toBe('Delhi');
    });

    it('should handle case-insensitive city filtering', async () => {
      const response = await request(app)
        .get('/api/routes?city=delhi')
        .expect(200);

      expect(response.body.routes).toHaveLength(1);
      expect(response.body.routes[0].city).toBe('Delhi');
    });

    it('should handle pagination parameters', async () => {
      const response = await request(app)
        .get('/api/routes?page=1&limit=2')
        .expect(200);

      expect(response.body.routes.length).toBeLessThanOrEqual(2);
      expect(response.body.pagination.currentPage).toBe(1);
      expect(response.body.pagination.limit).toBe(2);
    });

    it('should handle invalid pagination parameters', async () => {
      const response = await request(app)
        .get('/api/routes?page=invalid&limit=invalid')
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('should return empty results for non-existent city', async () => {
      const response = await request(app)
        .get('/api/routes?city=NonExistentCity')
        .expect(200);

      expect(response.body.routes).toHaveLength(0);
      expect(response.body.pagination.totalCount).toBe(0);
    });
  });

  describe('GET /api/routes/:routeId', () => {
    it('should return detailed route information', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/routes/${routeId}`)
        .expect(200);

      expect(response.body).toHaveProperty('route');
      const route = response.body.route;
      
      expect(route.routeId).toBe(routeId);
      expect(route).toHaveProperty('name');
      expect(route).toHaveProperty('city');
      expect(route).toHaveProperty('color');
      expect(route).toHaveProperty('stations');
      expect(route).toHaveProperty('segments');
      expect(route).toHaveProperty('totalDistance');
      expect(route).toHaveProperty('estimatedTotalTime');
      
      // Check stations are sorted by order
      const stations = route.stations;
      for (let i = 1; i < stations.length; i++) {
        expect(stations[i].order).toBeGreaterThan(stations[i - 1].order);
      }
    });

    it('should return 404 for non-existent route', async () => {
      const response = await request(app)
        .get('/api/routes/non-existent-route')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.code).toBe('NOT_FOUND');
      expect(response.body.error).toContain('not found');
    });

    it('should validate route ID parameter', async () => {
      // Test with whitespace-only route ID - should return 400 validation error
      const response = await request(app)
        .get('/api/routes/%20') // URL encoded space
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.code).toBe('VALIDATION_ERROR');
      expect(response.body.error).toContain('Validation Error');
    });

    it('should calculate total distance and time correctly', async () => {
      const routeId = sampleRoutes[0].routeId;
      const response = await request(app)
        .get(`/api/routes/${routeId}`)
        .expect(200);

      const route = response.body.route;
      const expectedDistance = sampleRoutes[0].segments.reduce((sum, segment) => sum + segment.distance, 0);
      const expectedTime = sampleRoutes[0].segments.reduce((sum, segment) => sum + segment.averageTravelTime, 0);
      
      expect(route.totalDistance).toBe(expectedDistance);
      expect(route.estimatedTotalTime).toBe(expectedTime);
    });
  });

  describe('Error handling', () => {
    it('should handle database connection errors gracefully', async () => {
      // Temporarily close the connection to simulate error
      await mongoose.disconnect();
      
      const response = await request(app)
        .get('/api/routes')
        .expect(500);

      expect(response.body).toHaveProperty('error');
      
      // Reconnect for other tests
      const mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
    });

    it('should return proper error format', async () => {
      const response = await request(app)
        .get('/api/routes/non-existent')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body).toHaveProperty('code');
      expect(response.body).toHaveProperty('timestamp');
      expect(typeof response.body.timestamp).toBe('string');
    });
  });
});