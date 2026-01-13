# Design Document: India Real-Time Metro Tracker

## Overview

The India Real-Time Metro Tracker is a crowd-sourced Progressive Web Application that provides real-time metro train tracking without relying on official APIs. The system leverages anonymous sensor data from users' mobile devices to infer train positions and provide accurate ETAs through intelligent signal processing and real-time communication.

The architecture follows a distributed approach where mobile devices act as "mobile probes" contributing anonymous sensor data, while a scalable backend processes this data to infer train positions and broadcast updates to all connected users in real-time.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Mobile Clients"
        PWA[PWA Frontend]
        Sensors[Device Sensors]
        Cache[Local Cache]
    end
    
    subgraph "Load Balancer & CDN"
        LB[Load Balancer]
        CDN[CDN for Static Assets]
    end
    
    subgraph "Backend Services"
        API[Express API Server]
        WS[Socket.IO WebSocket Server]
        IE[Inference Engine]
    end
    
    subgraph "Data Layer"
        MongoDB[(MongoDB)]
        Redis[(Redis Cache & Pub/Sub)]
    end
    
    PWA --> CDN
    PWA <--> LB
    LB --> API
    LB --> WS
    
    Sensors --> PWA
    PWA --> Cache
    
    API --> MongoDB
    API --> Redis
    WS --> Redis
    IE --> MongoDB
    IE --> Redis
    
    Redis --> WS
```

### Component Architecture

The system is designed with clear separation of concerns:

1. **Frontend Layer**: React-based PWA with offline capabilities
2. **Communication Layer**: Socket.IO for real-time bidirectional communication
3. **API Layer**: RESTful endpoints for data retrieval and signal submission
4. **Processing Layer**: Inference engine for signal clustering and train position calculation
5. **Data Layer**: MongoDB for persistent storage, Redis for caching and pub/sub

## Components and Interfaces

### Frontend Components

#### PWA Application (React + Next.js)
- **Purpose**: Main user interface with offline capabilities
- **Key Features**:
  - Service worker for offline caching and background sync
  - Web app manifest for installability
  - Responsive design optimized for mobile devices
- **Caching Strategy**: 
  - Cache-first for static assets (CSS, JS, images)
  - Network-first for dynamic data with cache fallback
  - Stale-while-revalidate for route and station data

#### Signal Collection Module
- **Purpose**: Collect anonymous sensor data from mobile devices
- **Sensors Accessed**:
  - Cell tower information (via Network Information API approximation)
  - Wi-Fi scanning (where available and consented)
  - Accelerometer and gyroscope data
  - Occasional GPS bursts for calibration
- **Privacy Features**:
  - Explicit consent modal before sensor access
  - Data anonymization before transmission
  - Configurable sampling rates to minimize battery impact

#### Interactive Map Component (Leaflet.js)
- **Purpose**: Display metro routes, stations, and live train positions
- **Features**:
  - Custom tile layers optimized for metro visualization
  - Real-time train markers with ETA information
  - Route selection and filtering
  - Zoom and pan controls optimized for mobile

#### Real-Time Communication Client
- **Purpose**: Maintain persistent connection for live updates
- **Implementation**: Socket.IO client with automatic reconnection
- **Room Management**: Join/leave route-specific rooms for targeted updates

### Backend Components

#### Express API Server
- **Endpoints**:
  - `GET /routes` - Retrieve available metro routes
  - `GET /stations/:routeId` - Get stations for specific route
  - `POST /signal/report` - Accept anonymous signal data
  - `GET /trains/live?routeId=XXX` - Current train positions
- **Middleware**: Request validation, rate limiting, CORS handling
- **Security**: HTTPS enforcement, input sanitization, API key validation

#### Socket.IO WebSocket Server
- **Purpose**: Real-time bidirectional communication
- **Room Management**: Route-based rooms for efficient message broadcasting
- **Events**:
  - Client → Server: `newSignalReport(data)`
  - Server → Client: `trainUpdate({trainId, position, ETA})`
- **Scaling**: Redis adapter for multi-instance deployment

#### Inference Engine
- **Purpose**: Process crowd-sourced signals to infer train positions
- **Processing Pipeline**:
  1. **Signal Aggregation**: Group incoming reports in 10-30 second windows
  2. **Pattern Matching**: Compare signal clusters against known route patterns
  3. **Position Calculation**: Use probabilistic algorithms to determine train locations
  4. **ETA Computation**: Calculate arrival times based on historical data and current position
- **Algorithms**:
  - Cell tower sequence matching for route segment identification
  - Accelerometer pattern analysis for station stop detection
  - GPS calibration for position accuracy improvement
  - Kalman filtering for smooth position tracking

### Data Models

#### Signal Report
```typescript
interface SignalReport {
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
```

#### Train Position
```typescript
interface TrainPosition {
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
```

#### Route Definition
```typescript
interface Route {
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
```

#### Signal Cluster
```typescript
interface SignalCluster {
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
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Based on the prework analysis, I'll now define the key correctness properties that can be tested through property-based testing:

### Property Reflection

After reviewing all testable properties from the prework analysis, I've identified several areas where properties can be consolidated to eliminate redundancy:

- Properties 1.1 and 10.4 both test processing time limits - these can be combined into a single comprehensive processing performance property
- Properties 1.2 and 4.3 both test broadcasting behavior - these can be combined into a single targeted broadcasting property  
- Properties 2.1, 2.2, 2.3, 2.4 all test sensor data collection - these can be combined into a comprehensive sensor collection property
- Properties 3.3 and 3.4 both test offline functionality - these can be combined into a single offline behavior property
- Properties 6.1, 6.2, 6.3, 6.4, 6.5, 6.6 all test inference engine behavior - these can be combined into fewer comprehensive inference properties

### Core Correctness Properties

**Property 1: Signal Processing Performance**
*For any* metro route with sufficient signal reports, the system should infer train positions and broadcast updates within 30 seconds of receiving the data
**Validates: Requirements 1.1, 10.4**

**Property 2: Targeted Broadcasting**
*For any* train position update, the system should broadcast only to users in the relevant route room within 2 seconds
**Validates: Requirements 1.2, 4.3**

**Property 3: ETA Accuracy**
*For any* calculated ETA on high-traffic routes, the estimated time should be within ±2 minutes of the actual travel time based on historical data
**Validates: Requirements 1.3**

**Property 4: Sensor Data Collection**
*For any* user who opts in to data sharing, the system should collect available sensor data (cell tower, Wi-Fi, accelerometer, GPS) while respecting sampling frequency limits
**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.6**

**Property 5: Data Anonymization**
*For any* signal data transmitted or stored, the data should contain no personal identifiers (IP addresses, device IDs, or other tracking information)
**Validates: Requirements 2.5, 7.2**

**Property 6: Consent Enforcement**
*For any* sensor access attempt, the system should block access until explicit user consent is granted
**Validates: Requirements 2.7**

**Property 7: PWA Performance**
*For any* user visiting the app on a 3G connection, the interface should load within 3 seconds
**Validates: Requirements 3.2**

**Property 8: Offline Functionality**
*For any* offline state, the system should display cached data and show connectivity status while maintaining essential functionality
**Validates: Requirements 3.3, 3.4**

**Property 9: Route Room Management**
*For any* user selecting a metro route, the system should join them to the appropriate route room and only receive updates for that route
**Validates: Requirements 4.2**

**Property 10: Connection Resilience**
*For any* network interruption, the system should automatically reconnect and display appropriate offline status
**Validates: Requirements 4.4, 4.5**

**Property 11: Map Marker Display**
*For any* available train position, the system should display a corresponding marker on the map with accurate ETA information when tapped
**Validates: Requirements 5.2, 5.3**

**Property 12: Signal Clustering**
*For any* set of signal reports received within a time window, the inference engine should group them into appropriate clusters for pattern matching
**Validates: Requirements 6.1, 6.2**

**Property 13: Position Inference**
*For any* signal cluster with sufficient data, the inference engine should correlate patterns with route segments and compute probabilistic train positions
**Validates: Requirements 6.3, 6.4, 6.5, 6.6**

**Property 14: Opt-out Enforcement**
*For any* user who opts out of data sharing, the system should immediately stop collecting sensor data from their device
**Validates: Requirements 7.4**

**Property 15: Data Aggregation Privacy**
*For any* signal data indexing operation, individual signals should be aggregated to prevent user tracking
**Validates: Requirements 7.5**

**Property 16: Data Retention**
*For any* signal report older than the retention period, the system should automatically purge the data
**Validates: Requirements 7.6**

**Property 17: API Input Validation**
*For any* invalid API request, the system should return appropriate error responses without processing the request
**Validates: Requirements 9.6**

**Property 18: Concurrent Connection Handling**
*For any* metro route, the system should handle at least 10,000 concurrent WebSocket connections without degradation
**Validates: Requirements 10.1**

**Property 19: Client-side Debouncing**
*For any* signal reporting session, the system should limit report frequency according to configured debouncing rules
**Validates: Requirements 10.3**

**Property 20: API Response Performance**
*For any* API endpoint under normal load, the system should respond within 3 seconds
**Validates: Requirements 10.5**

<function_calls>
<invoke name="prework">
<parameter name="featureName">metro-tracker

## Error Handling

### Client-Side Error Handling

**Network Connectivity Issues**
- Implement exponential backoff for WebSocket reconnection attempts
- Display clear offline indicators when network is unavailable
- Queue signal reports locally when offline and sync when connection is restored
- Gracefully degrade functionality when real-time updates are unavailable

**Sensor Access Failures**
- Handle permission denied scenarios with clear user messaging
- Provide fallback functionality when sensors are unavailable
- Implement progressive enhancement based on available sensor capabilities
- Log sensor access failures for debugging without storing personal data

**PWA Installation Issues**
- Detect and handle service worker registration failures
- Provide manual installation instructions when automatic prompts fail
- Handle cache storage quota exceeded scenarios
- Implement cache cleanup strategies for storage management

### Server-Side Error Handling

**Signal Processing Errors**
- Validate signal data format and reject malformed reports
- Handle insufficient signal data scenarios gracefully
- Implement circuit breakers for external service dependencies
- Log processing errors with anonymized data for debugging

**Database Connection Issues**
- Implement connection pooling with automatic retry logic
- Handle MongoDB and Redis connection failures with graceful degradation
- Implement read replicas for high availability
- Cache critical data in memory for temporary database outages

**WebSocket Connection Management**
- Handle client disconnections gracefully without memory leaks
- Implement heartbeat mechanisms to detect stale connections
- Manage room membership cleanup for disconnected clients
- Handle server restart scenarios with client reconnection

**API Rate Limiting and Abuse Prevention**
- Implement rate limiting per IP and per route
- Handle DDoS scenarios with automatic scaling and filtering
- Validate and sanitize all input data to prevent injection attacks
- Implement API key validation and rotation mechanisms

## Testing Strategy

### Dual Testing Approach

The testing strategy employs both unit testing and property-based testing to ensure comprehensive coverage:

**Unit Tests**: Focus on specific examples, edge cases, and integration points
- Test specific API endpoints with known inputs and expected outputs
- Verify error handling scenarios with controlled conditions
- Test component integration and data flow between services
- Validate security measures and input sanitization

**Property-Based Tests**: Verify universal properties across all inputs
- Test correctness properties with randomized inputs to discover edge cases
- Validate system behavior under various load conditions
- Ensure data consistency and integrity across all operations
- Verify performance characteristics under different scenarios

### Property-Based Testing Configuration

**Testing Framework**: Fast-check for JavaScript/TypeScript property-based testing
- Minimum 100 iterations per property test to ensure thorough coverage
- Custom generators for domain-specific data types (signal reports, train positions, routes)
- Shrinking capabilities to find minimal failing examples
- Deterministic test execution with configurable seeds

**Test Organization**:
- Each correctness property implemented as a single property-based test
- Tests tagged with feature name and property reference for traceability
- Tag format: **Feature: metro-tracker, Property {number}: {property_text}**
- Separate test suites for frontend, backend, and integration testing

**Performance Testing**:
- Load testing for concurrent WebSocket connections (Property 18)
- Stress testing for signal processing under high volume (Property 1)
- Latency testing for real-time communication (Property 2)
- Endurance testing for long-running inference processes

### Test Data Management

**Anonymized Test Data**:
- Generate realistic but anonymous signal data for testing
- Use synthetic route and station data that mirrors real metro systems
- Implement data factories for consistent test data generation
- Ensure no real user data is used in testing environments

**Test Environment Isolation**:
- Separate test databases and Redis instances
- Mock external services and APIs
- Isolated WebSocket testing with controlled client connections
- Containerized testing environments for consistency

### Continuous Integration

**Automated Testing Pipeline**:
- Run unit tests on every commit
- Execute property-based tests on pull requests
- Performance regression testing on release candidates
- Security scanning and dependency vulnerability checks

**Test Coverage Requirements**:
- Minimum 80% code coverage for unit tests
- All correctness properties must have corresponding property-based tests
- Critical path testing for real-time communication and inference engine
- Cross-browser testing for PWA functionality

This comprehensive testing strategy ensures that the India Real-Time Metro Tracker maintains high reliability, performance, and correctness across all its complex crowd-sourced tracking capabilities.