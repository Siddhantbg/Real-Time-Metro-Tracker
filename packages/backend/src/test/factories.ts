/**
 * Data factory functions for testing
 * These functions generate valid test data for all data models
 */

import { SignalReport, TrainPosition, Route, SignalCluster } from '../types';

/**
 * Creates a valid SignalReport for testing
 */
export function createSignalReport(overrides: Partial<SignalReport> = {}): SignalReport {
  return {
    timestamp: new Date(),
    routeId: 'delhi-blue-line',
    anonymizedDeviceId: 'hash_' + Math.random().toString(36).substring(7),
    cellTowerData: {
      approximateSignalStrength: -75,
      networkType: '4G'
    },
    wifiData: {
      nearbyNetworks: [
        {
          ssidHash: 'wifi_hash_' + Math.random().toString(36).substring(7),
          signalStrength: -45
        }
      ]
    },
    accelerometerData: {
      x: 0.1,
      y: 0.2,
      z: 9.8,
      magnitude: 9.82
    },
    gpsData: {
      latitude: 28.6139,
      longitude: 77.2090,
      accuracy: 10
    },
    ...overrides
  };
}

/**
 * Creates a valid TrainPosition for testing
 */
export function createTrainPosition(overrides: Partial<TrainPosition> = {}): TrainPosition {
  return {
    trainId: 'train_' + Math.random().toString(36).substring(7),
    routeId: 'delhi-blue-line',
    position: {
      latitude: 28.6139,
      longitude: 77.2090,
      segmentId: 'segment_1_2',
      confidence: 0.85
    },
    direction: 'northbound',
    nextStations: [
      {
        stationId: 'station_2',
        eta: 120,
        confidence: 0.9
      },
      {
        stationId: 'station_3',
        eta: 300,
        confidence: 0.8
      }
    ],
    lastUpdated: new Date(),
    passengerLoad: 'medium',
    ...overrides
  };
}

/**
 * Creates a valid Route for testing
 */
export function createRoute(overrides: Partial<Route> = {}): Route {
  return {
    routeId: 'delhi-blue-line',
    name: 'Blue Line',
    city: 'Delhi',
    color: '#0066CC',
    stations: [
      {
        stationId: 'station_1',
        name: 'Dwarka Sector 21',
        position: {
          latitude: 28.5821,
          longitude: 77.0583
        },
        order: 0
      },
      {
        stationId: 'station_2',
        name: 'Dwarka Sector 8',
        position: {
          latitude: 28.5889,
          longitude: 77.0708
        },
        order: 1
      },
      {
        stationId: 'station_3',
        name: 'Dwarka Sector 9',
        position: {
          latitude: 28.5944,
          longitude: 77.0792
        },
        order: 2
      }
    ],
    segments: [
      {
        segmentId: 'segment_1_2',
        fromStation: 'station_1',
        toStation: 'station_2',
        distance: 1200,
        averageTravelTime: 90,
        cellTowerSequence: ['tower_1', 'tower_2', 'tower_3']
      },
      {
        segmentId: 'segment_2_3',
        fromStation: 'station_2',
        toStation: 'station_3',
        distance: 1000,
        averageTravelTime: 75,
        cellTowerSequence: ['tower_3', 'tower_4', 'tower_5']
      }
    ],
    ...overrides
  };
}

/**
 * Creates a valid SignalCluster for testing
 */
export function createSignalCluster(overrides: Partial<SignalCluster> = {}): SignalCluster {
  const now = new Date();
  const start = new Date(now.getTime() - 30000); // 30 seconds ago
  
  return {
    clusterId: 'cluster_' + Math.random().toString(36).substring(7),
    routeId: 'delhi-blue-line',
    timeWindow: {
      start,
      end: now
    },
    signalCount: 15,
    aggregatedData: {
      averageAcceleration: {
        x: 0.05,
        y: 0.1,
        z: 9.8
      },
      dominantCellTowers: ['tower_1', 'tower_2'],
      commonWifiNetworks: ['wifi_hash_1', 'wifi_hash_2'],
      approximatePosition: {
        latitude: 28.6139,
        longitude: 77.2090,
        radius: 100
      }
    },
    inferredSegment: 'segment_1_2',
    confidence: 0.75,
    ...overrides
  };
}

/**
 * Creates an anonymized SignalReport (no personal identifiers)
 */
export function createAnonymizedSignalReport(overrides: Partial<SignalReport> = {}): SignalReport {
  const report = createSignalReport(overrides);
  
  // Only anonymize device ID if not provided in overrides
  if (!overrides.anonymizedDeviceId) {
    report.anonymizedDeviceId = 'anon_' + Math.random().toString(36).substring(7);
  }
  
  // Hash Wi-Fi SSIDs if present - always ensure they're properly hashed
  if (report.wifiData) {
    report.wifiData.nearbyNetworks = report.wifiData.nearbyNetworks.map(network => ({
      ...network,
      ssidHash: network.ssidHash.startsWith('hash_') ? network.ssidHash : 'hash_' + Math.random().toString(36).substring(7)
    }));
  }
  
  return report;
}

/**
 * Creates multiple SignalReports for testing clustering
 */
export function createSignalReportBatch(count: number, routeId: string = 'delhi-blue-line'): SignalReport[] {
  const reports: SignalReport[] = [];
  const baseTime = new Date();
  
  for (let i = 0; i < count; i++) {
    reports.push(createSignalReport({
      routeId,
      timestamp: new Date(baseTime.getTime() + (i * 1000)), // 1 second apart
      anonymizedDeviceId: `device_${i}`
    }));
  }
  
  return reports;
}

/**
 * Creates a Route with multiple stations for comprehensive testing
 */
export function createComplexRoute(stationCount: number = 10): Route {
  const stations = [];
  const segments = [];
  
  // Generate stations along a line
  for (let i = 0; i < stationCount; i++) {
    stations.push({
      stationId: `station_${i}`,
      name: `Station ${i}`,
      position: {
        latitude: 28.6 + (i * 0.01), // Spread along latitude
        longitude: 77.2 + (i * 0.01)
      },
      order: i
    });
    
    // Create segments between consecutive stations
    if (i > 0) {
      segments.push({
        segmentId: `segment_${i-1}_${i}`,
        fromStation: `station_${i-1}`,
        toStation: `station_${i}`,
        distance: 1000 + Math.random() * 500, // 1-1.5km
        averageTravelTime: 60 + Math.random() * 30, // 60-90 seconds
        cellTowerSequence: [`tower_${i-1}`, `tower_${i}`]
      });
    }
  }
  
  return createRoute({
    routeId: 'test-complex-route',
    name: 'Complex Test Route',
    stations,
    segments
  });
}