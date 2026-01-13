import { Router, Request, Response, NextFunction } from 'express';
import { RouteModel } from '../models';
import { validateParams, validateQuery, RouteIdParamsSchema, PaginationQuerySchema } from '../middleware/validation';
import { NotFoundError, ValidationError } from '../middleware/errorHandler';
import { z } from 'zod';

const router = Router();

// Query schema for routes endpoint
const RoutesQuerySchema = z.object({
  city: z.string().optional(),
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('50')
}).transform(data => ({
  city: data.city,
  page: Math.max(1, data.page),
  limit: Math.min(100, Math.max(1, data.limit)) // Cap at 100 items per page
}));

/**
 * GET /routes
 * Retrieve available metro routes with optional city filtering
 */
router.get('/', validateQuery(RoutesQuerySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = req.query as any; // Validated by middleware
    const { city, page, limit } = query;
    
    // Build query filter
    const filter: any = {};
    if (city) {
      filter.city = { $regex: new RegExp(city, 'i') }; // Case-insensitive search
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Execute query with pagination
    const [routes, totalCount] = await Promise.all([
      RouteModel.find(filter)
        .select('routeId name city color stations')
        .sort({ city: 1, name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      RouteModel.countDocuments(filter)
    ]);

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    res.json({
      routes: routes.map(route => ({
        routeId: route.routeId,
        name: route.name,
        city: route.city,
        color: route.color,
        stationCount: route.stations.length
      })),
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage,
        hasPrevPage,
        limit
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /routes/:routeId
 * Get detailed information about a specific route
 */
router.get('/:routeId', validateParams(RouteIdParamsSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { routeId } = req.params;

    // Additional validation for empty or whitespace-only route IDs
    if (!routeId || routeId.trim().length === 0) {
      throw new ValidationError('Route ID cannot be empty');
    }

    const route = await RouteModel.findOne({ routeId }).lean();
    
    if (!route) {
      throw new NotFoundError(`Route with ID '${routeId}' not found`);
    }

    res.json({
      route: {
        routeId: route.routeId,
        name: route.name,
        city: route.city,
        color: route.color,
        stations: route.stations.sort((a, b) => a.order - b.order),
        segments: route.segments,
        totalDistance: route.segments.reduce((sum, segment) => sum + segment.distance, 0),
        estimatedTotalTime: route.segments.reduce((sum, segment) => sum + segment.averageTravelTime, 0)
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;