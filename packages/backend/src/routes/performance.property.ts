/**
 * Property-based tests for API response performance
 * Feature: metro-tracker, Property 20: API Response Performance
 * Validates: Requirements 10.5
 */

import fc from 'fast-check';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import express from 'express';
import { RouteModel, TrainPositionModel } from '../models';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';
import routesRouter from './routes';
import stationsRouter from './stations';
import trainsRouter from './trains';
import { sampleRoutes } from '../utils/seedData';

// Create test app
const app = express();
app.use(express.json());
app.use('/api/routes', routesRouter);
app.use('/api/stations', stationsRouter);
app.use('/api/trains', trainsRouter);
app.use(notFoundHandler);
app.use(errorHandler);

describe('Property 20: API Response Performance', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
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
    await TrainPositionModel.deleteMany({});
    await RouteModel.insertMany(sampleRoutes);

    // Add some sample train positions
    const sampleTrainPositions = [
      {
        trainId: 'train-001',
        routeId: 'delhi-blue-line',
        position: {
          latitude: 28.6460,
          longitude: 77.1200,
          segmentId: 'rajouri-ramesh',
          confidence: 0.9
        },
        direction: 'eastbound' as const,
        nextStations: [
          { stationId: 'ramesh-nagar', eta: 120, confidence: 0.8 }
        ],
        lastUpdated: new Date(),
        passengerLoad: 'medium' as const
      },
      {
        trainId: 'train-002',
        routeId: 'chennai-blue-line',
        position: {
          latitude: 12.9900,
          longitude: 80.1693,
          segmentId: 'airport-meenambakkam',
          confidence: 0.85
        },
        direction: 'southbound' as const,
        nextStations: [
          { stationId: 'meenambakkam', eta: 180, confidence: 0.9 }
        ],
        lastUpdated: new Date(),
        passengerLoad: 'low' as const
      }
    ];

    await TrainPositionModel.insertMany(sampleTrainPositions);
  });

  /**
   * Property 20: API Response Performance
   * For any API endpoint under normal load, the system should respond within 3 seconds
   * Validates: Requirements 10.5
   */
  it('should respond to routes endpoint within 3 seconds', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate various query parameters
        fc.record({
          city: fc.oneof(
            fc.constant(undefined),
            fc.constantFrom('Delhi', 'Chennai', 'Mumbai', 'Bangalore', 'Hyderabad')
          ),
          page: fc.oneof(
            fc.constant(undefined),
            fc.integer({ min: 1, max: 5 }).map(n => n.toString())
          ),
          limit: fc.oneof(
            fc.constant(undefined),
            fc.integer({ min: 1, max: 50 }).map(n => n.toString())
          )
        }),
        async (queryParams) => {
          const startTime = Date.now();
          
          // Build query string
          const queryString = new URLSearchParams();
          Object.entries(queryParams).forEach(([key, value]) => {
            if (value !== undefined) {
              queryString.append(key, value);
            }
          });

          const response = await request(app)
            .get(`/api/routes?${queryString.toString()}`)
            .timeout(5000); // 5 second timeout to prevent hanging

          const responseTime = Date.now() - startTime;

          // Should respond within 3 seconds (3000ms)
          expect(responseTime).toBeLessThan(3000);
          
          // Should return successful response
          expect([200, 400]).toContain(response.status);
        }
      ),
      { numRuns: 2 }
    );
  });

  it('should respond to stations endpoint within 3 seconds', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate route IDs from our sample data
        fc.constantFrom(...sampleRoutes.map(r => r.routeId)),
        async (routeId) => {
          const startTime = Date.now();

          const response = await request(app)
            .get(`/api/stations/${routeId}`)
            .timeout(5000);

          const responseTime = Date.now() - startTime;

          // Should respond within 3 seconds
          expect(responseTime).toBeLessThan(3000);
          
          // Should return successful response
          expect(response.status).toBe(200);
        }
      ),
      { numRuns: 2 }
    );
  });

  it('should respond to live trains endpoint within 3 seconds', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate various query parameters for live trains
        fc.record({
          routeId: fc.oneof(
            fc.constant(undefined),
            fc.constantFrom(...sampleRoutes.map(r => r.routeId))
          ),
          limit: fc.oneof(
            fc.constant(undefined),
            fc.integer({ min: 1, max: 20 }).map(n => n.toString())
          ),
          maxAge: fc.oneof(
            fc.constant(undefined),
            fc.integer({ min: 60, max: 600 }).map(n => n.toString()) // 1-10 minutes
          )
        }),
        async (queryParams) => {
          const startTime = Date.now();
          
          // Build query string
          const queryString = new URLSearchParams();
          Object.entries(queryParams).forEach(([key, value]) => {
            if (value !== undefined) {
              queryString.append(key, value);
            }
          });

          const response = await request(app)
            .get(`/api/trains/live?${queryString.toString()}`)
            .timeout(5000);

          const responseTime = Date.now() - startTime;

          // Should respond within 3 seconds
          expect(responseTime).toBeLessThan(3000);
          
          // Should return successful response
          expect([200, 400]).toContain(response.status);
        }
      ),
      { numRuns: 2 }
    );
  });

  it('should handle concurrent requests within performance limits', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate number of concurrent requests (2-5)
        fc.integer({ min: 2, max: 5 }),
        async (concurrentRequests) => {
          const startTime = Date.now();
          
          // Create multiple concurrent requests
          const requests = Array.from({ length: concurrentRequests }, () =>
            request(app)
              .get('/api/routes')
              .timeout(5000)
          );

          const responses = await Promise.all(requests);
          const totalTime = Date.now() - startTime;

          // All requests should complete within reasonable time
          // Allow more time for concurrent requests but still reasonable
          expect(totalTime).toBeLessThan(5000); // 5 seconds for concurrent requests
          
          // All responses should be successful
          responses.forEach(response => {
            expect(response.status).toBe(200);
          });
        }
      ),
      { numRuns: 2 }
    );
  });

  it('should maintain performance with various data sizes', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate different limit values to test various response sizes
        fc.integer({ min: 1, max: 50 }),
        async (limit) => {
          const startTime = Date.now();

          const response = await request(app)
            .get(`/api/routes?limit=${limit}`)
            .timeout(5000);

          const responseTime = Date.now() - startTime;

          // Should respond within 3 seconds regardless of data size
          expect(responseTime).toBeLessThan(3000);
          expect(response.status).toBe(200);
          
          // Response should respect the limit
          expect(response.body.routes.length).toBeLessThanOrEqual(limit);
        }
      ),
      { numRuns: 2 }
    );
  });

  it('should handle edge case requests efficiently', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate edge case scenarios
        fc.oneof(
          fc.constant({ endpoint: '/api/routes', query: '?page=1&limit=1' }),
          fc.constant({ endpoint: '/api/routes', query: '?city=NonExistent' }),
          fc.constant({ endpoint: '/api/trains/live', query: '?maxAge=60' }),
          fc.constant({ endpoint: '/api/stations/non-existent-route', query: '' })
        ),
        async (testCase) => {
          const startTime = Date.now();

          const response = await request(app)
            .get(`${testCase.endpoint}${testCase.query}`)
            .timeout(5000);

          const responseTime = Date.now() - startTime;

          // Should respond within 3 seconds even for edge cases
          expect(responseTime).toBeLessThan(3000);
          
          // Should return appropriate response (success or error)
          expect([200, 404]).toContain(response.status);
        }
      ),
      { numRuns: 2 }
    );
  });
});