import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from './errorHandler';

export function validateBody(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(error);
      } else {
        next(new ValidationError('Invalid request body'));
      }
    }
  };
}

export function validateQuery(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.query = schema.parse(req.query);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(error);
      } else {
        next(new ValidationError('Invalid query parameters'));
      }
    }
  };
}

export function validateParams(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.params = schema.parse(req.params);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(error);
      } else {
        next(new ValidationError('Invalid path parameters'));
      }
    }
  };
}

// Common validation schemas for API endpoints
import { z } from 'zod';

export const RouteIdParamsSchema = z.object({
  routeId: z.string().min(1, 'Route ID is required').refine(
    (val) => val.trim().length > 0,
    { message: 'Route ID cannot be empty or whitespace only' }
  )
});

export const LiveTrainsQuerySchema = z.object({
  routeId: z.string().min(1, 'Route ID is required').refine(
    (val) => val.trim().length > 0,
    { message: 'Route ID cannot be empty or whitespace only' }
  ).optional()
});

export const PaginationQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('50')
}).transform(data => ({
  page: Math.max(1, data.page),
  limit: Math.min(100, Math.max(1, data.limit)) // Cap at 100 items per page
}));