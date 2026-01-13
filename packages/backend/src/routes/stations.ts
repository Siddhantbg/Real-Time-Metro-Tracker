import { Router, Request, Response, NextFunction } from 'express';
import { RouteModel } from '../models';
import { validateParams, RouteIdParamsSchema } from '../middleware/validation';
import { NotFoundError, ValidationError } from '../middleware/errorHandler';

const router = Router();

/**
 * GET /stations/:routeId
 * Get stations for a specific route, ordered by their sequence
 */
router.get('/:routeId', validateParams(RouteIdParamsSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { routeId } = req.params;

    // Additional validation for empty or whitespace-only route IDs
    if (!routeId || routeId.trim().length === 0) {
      throw new ValidationError('Route ID cannot be empty');
    }

    const route = await RouteModel.findOne({ routeId })
      .select('routeId name city stations')
      .lean();
    
    if (!route) {
      throw new NotFoundError(`Route with ID '${routeId}' not found`);
    }

    // Sort stations by order and add additional metadata
    const stations = route.stations
      .sort((a, b) => a.order - b.order)
      .map((station, index) => ({
        stationId: station.stationId,
        name: station.name,
        position: station.position,
        order: station.order,
        isTerminal: index === 0 || index === route.stations.length - 1,
        nextStation: index < route.stations.length - 1 ? 
          route.stations.find(s => s.order === station.order + 1)?.stationId : null,
        previousStation: index > 0 ? 
          route.stations.find(s => s.order === station.order - 1)?.stationId : null
      }));

    res.json({
      routeId: route.routeId,
      routeName: route.name,
      city: route.city,
      stations,
      totalStations: stations.length
    });
  } catch (error) {
    next(error);
  }
});

export default router;