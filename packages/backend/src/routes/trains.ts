import { Router, Request, Response, NextFunction } from 'express';
import { TrainPositionModel } from '../models';
import { validateQuery } from '../middleware/validation';
import { NotFoundError, ValidationError } from '../middleware/errorHandler';
import { cacheManager } from '../utils/cache';
import { z } from 'zod';

const router = Router();

// Query schema for live trains endpoint
const LiveTrainsQuerySchema = z.object({
  routeId: z.string().min(1, 'Route ID is required').refine(
    (val) => val.trim().length > 0,
    { message: 'Route ID cannot be empty or whitespace only' }
  ).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('20'),
  maxAge: z.string().regex(/^\d+$/).transform(Number).optional().default('300') // 5 minutes default
}).transform(data => ({
  routeId: data.routeId,
  limit: Math.min(100, Math.max(1, data.limit)), // Cap at 100 trains
  maxAge: Math.min(3600, Math.max(60, data.maxAge)) // Between 1 minute and 1 hour
}));

/**
 * GET /trains/live
 * Get current live train positions with optional route filtering
 */
router.get('/live', validateQuery(LiveTrainsQuerySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = req.query as any; // Validated by middleware
    const { routeId, limit, maxAge } = query;

    // Generate cache key based on query parameters
    const cacheKey = `live-trains:${routeId || 'all'}:${limit}:${maxAge}`;
    
    // Try to get from cache first (30 second TTL for live data)
    const cachedResult = await cacheManager.get(cacheKey, { ttl: 30 }) as any;
    if (cachedResult) {
      res.json({
        ...cachedResult,
        metadata: {
          ...cachedResult.metadata,
          cached: true,
          cacheAge: Math.round((Date.now() - new Date(cachedResult.metadata.requestTime).getTime()) / 1000)
        }
      });
      return;
    }

    // Calculate cutoff time for "live" positions
    const cutoffTime = new Date(Date.now() - maxAge * 1000);

    // Build MongoDB query
    const filter: any = {
      lastUpdated: { $gte: cutoffTime }
    };

    if (routeId) {
      filter.routeId = routeId;
    }

    // Get latest position for each train (using aggregation to get most recent per trainId)
    const trainPositions = await TrainPositionModel.aggregate([
      {
        $match: filter
      },
      {
        $sort: { trainId: 1, lastUpdated: -1 }
      },
      {
        $group: {
          _id: '$trainId',
          latestPosition: { $first: '$$ROOT' }
        }
      },
      {
        $replaceRoot: { newRoot: '$latestPosition' }
      },
      {
        $sort: { lastUpdated: -1 }
      },
      {
        $limit: limit
      },
      {
        $project: {
          trainId: 1,
          routeId: 1,
          position: 1,
          direction: 1,
          nextStations: 1,
          lastUpdated: 1,
          passengerLoad: 1,
          // Add computed fields
          age: {
            $divide: [
              { $subtract: [new Date(), '$lastUpdated'] },
              1000
            ]
          }
        }
      }
    ]);

    // Group by route for better organization
    const trainsByRoute: { [routeId: string]: any[] } = {};
    let totalTrains = 0;

    trainPositions.forEach(train => {
      if (!trainsByRoute[train.routeId]) {
        trainsByRoute[train.routeId] = [];
      }
      trainsByRoute[train.routeId].push({
        trainId: train.trainId,
        position: train.position,
        direction: train.direction,
        nextStations: train.nextStations,
        lastUpdated: train.lastUpdated,
        age: Math.round(train.age), // Age in seconds
        passengerLoad: train.passengerLoad
      });
      totalTrains++;
    });

    // Calculate summary statistics
    const routeStats = Object.keys(trainsByRoute).map(routeId => ({
      routeId,
      trainCount: trainsByRoute[routeId].length,
      avgAge: Math.round(
        trainsByRoute[routeId].reduce((sum, train) => sum + train.age, 0) / 
        trainsByRoute[routeId].length
      ),
      directions: [...new Set(trainsByRoute[routeId].map(train => train.direction))]
    }));

    const result = {
      trains: trainsByRoute,
      summary: {
        totalTrains,
        routeCount: Object.keys(trainsByRoute).length,
        maxAge: maxAge,
        cutoffTime: cutoffTime.toISOString(),
        routeStats
      },
      metadata: {
        requestTime: new Date().toISOString(),
        limit,
        routeFilter: routeId || null,
        cached: false
      }
    };

    // Cache the result for 30 seconds
    await cacheManager.set(cacheKey, result, { ttl: 30 });

    res.json(result);

  } catch (error) {
    next(error);
  }
});

/**
 * GET /trains/live/:trainId
 * Get detailed information about a specific train
 */
router.get('/live/:trainId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { trainId } = req.params;

    if (!trainId || trainId.trim().length === 0) {
      throw new ValidationError('Train ID cannot be empty');
    }

    // Get the most recent position for this train
    const trainPosition = await TrainPositionModel.findOne({ trainId })
      .sort({ lastUpdated: -1 })
      .lean();

    if (!trainPosition) {
      throw new NotFoundError(`Train with ID '${trainId}' not found or no recent positions available`);
    }

    // Calculate age of the position data
    const age = Math.round((Date.now() - trainPosition.lastUpdated.getTime()) / 1000);

    // Get position history for this train (last 10 positions)
    const positionHistory = await TrainPositionModel.find({ trainId })
      .sort({ lastUpdated: -1 })
      .limit(10)
      .select('position lastUpdated')
      .lean();

    res.json({
      train: {
        trainId: trainPosition.trainId,
        routeId: trainPosition.routeId,
        position: trainPosition.position,
        direction: trainPosition.direction,
        nextStations: trainPosition.nextStations,
        lastUpdated: trainPosition.lastUpdated,
        age: age,
        passengerLoad: trainPosition.passengerLoad
      },
      history: positionHistory.map(pos => ({
        position: pos.position,
        timestamp: pos.lastUpdated,
        age: Math.round((Date.now() - pos.lastUpdated.getTime()) / 1000)
      })),
      metadata: {
        requestTime: new Date().toISOString(),
        historyCount: positionHistory.length
      }
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /trains/routes/:routeId/live
 * Get live trains for a specific route (alternative endpoint structure)
 */
router.get('/routes/:routeId/live', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { routeId } = req.params;
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));
    const maxAge = Math.min(3600, Math.max(60, parseInt(req.query.maxAge as string) || 300));

    if (!routeId || routeId.trim().length === 0) {
      throw new ValidationError('Route ID cannot be empty');
    }

    const cutoffTime = new Date(Date.now() - maxAge * 1000);

    // Get latest positions for trains on this route
    const trainPositions = await TrainPositionModel.aggregate([
      {
        $match: {
          routeId,
          lastUpdated: { $gte: cutoffTime }
        }
      },
      {
        $sort: { trainId: 1, lastUpdated: -1 }
      },
      {
        $group: {
          _id: '$trainId',
          latestPosition: { $first: '$$ROOT' }
        }
      },
      {
        $replaceRoot: { newRoot: '$latestPosition' }
      },
      {
        $sort: { lastUpdated: -1 }
      },
      {
        $limit: limit
      }
    ]);

    if (trainPositions.length === 0) {
      res.json({
        routeId,
        trains: [],
        summary: {
          totalTrains: 0,
          avgAge: 0,
          directions: []
        },
        metadata: {
          requestTime: new Date().toISOString(),
          maxAge,
          cutoffTime: cutoffTime.toISOString()
        }
      });
      return;
    }

    // Process train data
    const trains = trainPositions.map(train => ({
      trainId: train.trainId,
      position: train.position,
      direction: train.direction,
      nextStations: train.nextStations,
      lastUpdated: train.lastUpdated,
      age: Math.round((Date.now() - train.lastUpdated.getTime()) / 1000),
      passengerLoad: train.passengerLoad
    }));

    // Calculate summary
    const avgAge = Math.round(trains.reduce((sum, train) => sum + train.age, 0) / trains.length);
    const directions = [...new Set(trains.map(train => train.direction))];

    res.json({
      routeId,
      trains,
      summary: {
        totalTrains: trains.length,
        avgAge,
        directions
      },
      metadata: {
        requestTime: new Date().toISOString(),
        maxAge,
        cutoffTime: cutoffTime.toISOString(),
        limit
      }
    });

  } catch (error) {
    next(error);
  }
});

export default router;