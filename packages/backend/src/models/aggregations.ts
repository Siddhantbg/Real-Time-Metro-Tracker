/**
 * MongoDB aggregation pipelines for signal processing
 */

import { PipelineStage } from 'mongoose';

/**
 * Aggregation pipeline to group signals into time-based clusters
 */
export function createSignalClusteringPipeline(
  routeId: string,
  timeWindowMinutes: number = 0.5 // 30 seconds default
): PipelineStage[] {
  const timeWindowMs = timeWindowMinutes * 60 * 1000;
  
  return [
    // Match signals for the specific route
    {
      $match: {
        routeId: routeId,
        timestamp: {
          $gte: new Date(Date.now() - 60 * 60 * 1000) // Last hour
        }
      }
    },
    
    // Group signals into time windows
    {
      $group: {
        _id: {
          routeId: '$routeId',
          timeWindow: {
            $subtract: [
              '$timestamp',
              { $mod: [{ $toLong: '$timestamp' }, timeWindowMs] }
            ]
          }
        },
        signals: { $push: '$$ROOT' },
        signalCount: { $sum: 1 },
        avgAcceleration: {
          $avg: {
            $cond: [
              { $ne: ['$accelerometerData', null] },
              '$accelerometerData.magnitude',
              null
            ]
          }
        },
        cellTowers: {
          $addToSet: {
            $cond: [
              { $ne: ['$cellTowerData', null] },
              '$cellTowerData.networkType',
              null
            ]
          }
        },
        wifiNetworks: {
          $push: {
            $cond: [
              { $ne: ['$wifiData', null] },
              '$wifiData.nearbyNetworks.ssidHash',
              []
            ]
          }
        },
        gpsPositions: {
          $push: {
            $cond: [
              { $ne: ['$gpsData', null] },
              {
                lat: '$gpsData.latitude',
                lng: '$gpsData.longitude',
                accuracy: '$gpsData.accuracy'
              },
              null
            ]
          }
        }
      }
    },
    
    // Filter clusters with sufficient signals
    {
      $match: {
        signalCount: { $gte: 3 } // Minimum 3 signals for a cluster
      }
    },
    
    // Calculate cluster statistics
    {
      $addFields: {
        clusterId: {
          $concat: [
            '$_id.routeId',
            '_',
            { $toString: '$_id.timeWindow' }
          ]
        },
        timeWindow: {
          start: '$_id.timeWindow',
          end: { $add: ['$_id.timeWindow', timeWindowMs] }
        },
        dominantCellTowers: {
          $slice: [
            { $filter: { input: '$cellTowers', cond: { $ne: ['$$this', null] } } },
            5
          ]
        },
        commonWifiNetworks: {
          $slice: [
            {
              $reduce: {
                input: '$wifiNetworks',
                initialValue: [],
                in: { $concatArrays: ['$$value', '$$this'] }
              }
            },
            10
          ]
        },
        approximatePosition: {
          $cond: [
            { $gt: [{ $size: { $filter: { input: '$gpsPositions', cond: { $ne: ['$$this', null] } } } }, 0] },
            {
              $let: {
                vars: {
                  validGps: { $filter: { input: '$gpsPositions', cond: { $ne: ['$$this', null] } } }
                },
                in: {
                  latitude: { $avg: '$$validGps.lat' },
                  longitude: { $avg: '$$validGps.lng' },
                  radius: { $avg: '$$validGps.accuracy' }
                }
              }
            },
            null
          ]
        }
      }
    },
    
    // Project final cluster structure
    {
      $project: {
        _id: 0,
        clusterId: 1,
        routeId: '$_id.routeId',
        timeWindow: 1,
        signalCount: 1,
        aggregatedData: {
          averageAcceleration: {
            x: 0, // Would need individual signal processing
            y: 0,
            z: '$avgAcceleration'
          },
          dominantCellTowers: 1,
          commonWifiNetworks: 1,
          approximatePosition: 1
        },
        confidence: {
          $divide: [
            { $min: ['$signalCount', 20] }, // Cap at 20 for confidence calculation
            20
          ]
        }
      }
    },
    
    // Sort by confidence descending
    {
      $sort: { confidence: -1, 'timeWindow.start': -1 }
    }
  ];
}

/**
 * Aggregation pipeline to find recent train positions by route
 */
export function createRecentTrainPositionsPipeline(routeId: string): PipelineStage[] {
  return [
    // Match positions for the specific route
    {
      $match: {
        routeId: routeId,
        lastUpdated: {
          $gte: new Date(Date.now() - 10 * 60 * 1000) // Last 10 minutes
        }
      }
    },
    
    // Group by trainId to get latest position
    {
      $sort: { trainId: 1, lastUpdated: -1 }
    },
    {
      $group: {
        _id: '$trainId',
        latestPosition: { $first: '$$ROOT' }
      }
    },
    
    // Replace root with latest position
    {
      $replaceRoot: { newRoot: '$latestPosition' }
    },
    
    // Sort by confidence and last updated
    {
      $sort: { 'position.confidence': -1, lastUpdated: -1 }
    }
  ];
}

/**
 * Aggregation pipeline to calculate route statistics
 */
export function createRouteStatsPipeline(routeId: string): PipelineStage[] {
  return [
    // Match signals for the route in the last hour
    {
      $match: {
        routeId: routeId,
        timestamp: {
          $gte: new Date(Date.now() - 60 * 60 * 1000)
        }
      }
    },
    
    // Group by time intervals (5 minutes)
    {
      $group: {
        _id: {
          interval: {
            $subtract: [
              '$timestamp',
              { $mod: [{ $toLong: '$timestamp' }, 5 * 60 * 1000] }
            ]
          }
        },
        signalCount: { $sum: 1 },
        uniqueDevices: { $addToSet: '$anonymizedDeviceId' },
        avgSignalStrength: {
          $avg: {
            $cond: [
              { $ne: ['$cellTowerData', null] },
              '$cellTowerData.approximateSignalStrength',
              null
            ]
          }
        }
      }
    },
    
    // Calculate final statistics
    {
      $group: {
        _id: null,
        totalSignals: { $sum: '$signalCount' },
        avgSignalsPerInterval: { $avg: '$signalCount' },
        totalUniqueDevices: {
          $sum: { $size: '$uniqueDevices' }
        },
        avgSignalStrength: { $avg: '$avgSignalStrength' },
        intervals: { $push: '$$ROOT' }
      }
    },
    
    // Project final stats
    {
      $project: {
        _id: 0,
        routeId: routeId,
        timeRange: {
          start: new Date(Date.now() - 60 * 60 * 1000),
          end: new Date()
        },
        totalSignals: 1,
        avgSignalsPerInterval: { $round: ['$avgSignalsPerInterval', 2] },
        estimatedActiveUsers: '$totalUniqueDevices',
        avgSignalStrength: { $round: ['$avgSignalStrength', 2] },
        activityLevel: {
          $switch: {
            branches: [
              { case: { $gte: ['$avgSignalsPerInterval', 50] }, then: 'high' },
              { case: { $gte: ['$avgSignalsPerInterval', 20] }, then: 'medium' }
            ],
            default: 'low'
          }
        }
      }
    }
  ];
}

/**
 * Aggregation pipeline to clean up old data based on retention policies
 */
export function createDataCleanupPipeline(collectionType: 'signals' | 'clusters' | 'positions'): PipelineStage[] {
  const retentionHours = {
    signals: 7 * 24, // 7 days
    clusters: 24, // 1 day
    positions: 1 // 1 hour
  };
  
  const cutoffTime = new Date(Date.now() - retentionHours[collectionType] * 60 * 60 * 1000);
  
  const timeField = {
    signals: 'timestamp',
    clusters: 'timeWindow.end',
    positions: 'lastUpdated'
  };
  
  return [
    {
      $match: {
        [timeField[collectionType]]: { $lt: cutoffTime }
      }
    },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        oldestRecord: { $min: `$${timeField[collectionType]}` },
        newestRecord: { $max: `$${timeField[collectionType]}` }
      }
    }
  ];
}