/**
 * Core data model interfaces for the India Real-Time Metro Tracker
 * These interfaces define the structure of data flowing through the system
 */

export interface SignalReport {
  timestamp: Date;
  routeId: string;
  anonymizedDeviceId: string; // Hashed, rotated daily
  cellTowerData?: {
    approximateSignalStrength: number;
    networkType: string; // 3G, 4G, 5G
  };
  wifiData?: {
    nearbyNetworks: Array<{
      ssidHash: string; // Hashed SSID
      signalStrength: number;
    }>;
  };
  accelerometerData?: {
    x: number;
    y: number;
    z: number;
    magnitude: number;
  };
  gpsData?: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
}

export interface TrainPosition {
  trainId: string;
  routeId: string;
  position: {
    latitude: number;
    longitude: number;
    segmentId: string;
    confidence: number; // 0-1 confidence score
  };
  direction: 'northbound' | 'southbound' | 'eastbound' | 'westbound';
  nextStations: Array<{
    stationId: string;
    eta: number; // seconds
    confidence: number;
  }>;
  lastUpdated: Date;
  passengerLoad?: 'low' | 'medium' | 'high'; // Inferred from signal density
}

export interface Route {
  routeId: string;
  name: string;
  city: string;
  color: string;
  stations: Array<{
    stationId: string;
    name: string;
    position: {
      latitude: number;
      longitude: number;
    };
    order: number;
  }>;
  segments: Array<{
    segmentId: string;
    fromStation: string;
    toStation: string;
    distance: number; // meters
    averageTravelTime: number; // seconds
    cellTowerSequence?: string[]; // Known cell towers along segment
  }>;
}

export interface SignalCluster {
  clusterId: string;
  routeId: string;
  timeWindow: {
    start: Date;
    end: Date;
  };
  signalCount: number;
  aggregatedData: {
    averageAcceleration: {
      x: number;
      y: number;
      z: number;
    };
    dominantCellTowers: string[];
    commonWifiNetworks: string[];
    approximatePosition?: {
      latitude: number;
      longitude: number;
      radius: number; // uncertainty radius in meters
    };
  };
  inferredSegment?: string;
  confidence: number;
}