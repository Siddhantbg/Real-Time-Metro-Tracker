/**
 * Zod validation schemas for data models
 * These schemas ensure data integrity and type safety
 */

import { z } from 'zod';

// Signal Report validation schema
export const SignalReportSchema = z.object({
  timestamp: z.date(),
  routeId: z.string().min(1),
  anonymizedDeviceId: z.string().min(1),
  cellTowerData: z.object({
    approximateSignalStrength: z.number().min(-120).max(0), // dBm range
    networkType: z.enum(['3G', '4G', '5G'])
  }).optional(),
  wifiData: z.object({
    nearbyNetworks: z.array(z.object({
      ssidHash: z.string().min(1),
      signalStrength: z.number().min(-100).max(0) // dBm range
    })).max(20) // Limit to prevent abuse
  }).optional(),
  accelerometerData: z.object({
    x: z.number().refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'X acceleration must be a finite number' }
    ),
    y: z.number().refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'Y acceleration must be a finite number' }
    ),
    z: z.number().refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'Z acceleration must be a finite number' }
    ),
    magnitude: z.number().min(0).refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'Magnitude must be a finite number' }
    )
  }).optional(),
  gpsData: z.object({
    latitude: z.number().min(-90).max(90).refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'Latitude must be a finite number' }
    ),
    longitude: z.number().min(-180).max(180).refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'Longitude must be a finite number' }
    ),
    accuracy: z.number().min(0).max(10000).refine(
      (val) => !isNaN(val) && isFinite(val),
      { message: 'Accuracy must be a finite number' }
    ) // meters
  }).optional()
});

// Train Position validation schema
export const TrainPositionSchema = z.object({
  trainId: z.string().min(1),
  routeId: z.string().min(1),
  position: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    segmentId: z.string().min(1),
    confidence: z.number().min(0).max(1)
  }),
  direction: z.enum(['northbound', 'southbound', 'eastbound', 'westbound']),
  nextStations: z.array(z.object({
    stationId: z.string().min(1),
    eta: z.number().min(0).max(7200), // Max 2 hours
    confidence: z.number().min(0).max(1)
  })).max(10), // Reasonable limit
  lastUpdated: z.date(),
  passengerLoad: z.enum(['low', 'medium', 'high']).optional()
});

// Route validation schema
export const RouteSchema = z.object({
  routeId: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/), // Hex color
  stations: z.array(z.object({
    stationId: z.string().min(1),
    name: z.string().min(1),
    position: z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180)
    }),
    order: z.number().int().min(0)
  })).min(2), // At least 2 stations
  segments: z.array(z.object({
    segmentId: z.string().min(1),
    fromStation: z.string().min(1),
    toStation: z.string().min(1),
    distance: z.number().min(0).max(100000), // Max 100km segment
    averageTravelTime: z.number().min(0).max(7200), // Max 2 hours
    cellTowerSequence: z.array(z.string()).optional()
  }))
});

// Signal Cluster validation schema
export const SignalClusterSchema = z.object({
  clusterId: z.string().min(1),
  routeId: z.string().min(1),
  timeWindow: z.object({
    start: z.date(),
    end: z.date()
  }).refine(data => data.end > data.start, {
    message: "End time must be after start time"
  }),
  signalCount: z.number().int().min(1),
  aggregatedData: z.object({
    averageAcceleration: z.object({
      x: z.number().finite(),
      y: z.number().finite(),
      z: z.number().finite()
    }),
    dominantCellTowers: z.array(z.string()).max(10),
    commonWifiNetworks: z.array(z.string()).max(20),
    approximatePosition: z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      radius: z.number().min(0).max(10000) // Max 10km radius
    }).optional()
  }),
  inferredSegment: z.string().optional(),
  confidence: z.number().min(0).max(1)
});

// Input validation schemas for API endpoints (with string dates that get converted)
export const SignalReportInputSchema = SignalReportSchema.extend({
  timestamp: z.string().datetime().transform(str => new Date(str))
});

export const TrainPositionInputSchema = TrainPositionSchema.extend({
  lastUpdated: z.string().datetime().transform(str => new Date(str))
});

export const SignalClusterInputSchema = SignalClusterSchema.extend({
  timeWindow: z.object({
    start: z.string().datetime().transform(str => new Date(str)),
    end: z.string().datetime().transform(str => new Date(str))
  }).refine(data => data.end > data.start, {
    message: "End time must be after start time"
  })
});

// Type inference from schemas
export type SignalReportInput = z.infer<typeof SignalReportInputSchema>;
export type TrainPositionInput = z.infer<typeof TrainPositionInputSchema>;
export type SignalClusterInput = z.infer<typeof SignalClusterInputSchema>;