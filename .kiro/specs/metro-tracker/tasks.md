# Implementation Plan: India Real-Time Metro Tracker

## Overview

This implementation plan breaks down the India Real-Time Metro Tracker into discrete coding tasks that build incrementally toward a fully functional crowd-sourced metro tracking system. The plan follows a backend-first approach to establish core infrastructure, then builds the frontend PWA, and finally integrates real-time communication and inference capabilities.

## Tasks

- [x] 1. Set up project structure and core infrastructure
  - Create monorepo structure with separate frontend and backend packages
  - Set up TypeScript configuration for both client and server
  - Configure build tools (Next.js for frontend, Node.js for backend)
  - Set up testing framework (Jest + Fast-check for property-based testing)
  - Initialize MongoDB and Redis connections with environment configuration
  - _Requirements: 8.1, 8.2_

- [x] 2. Implement core data models and validation
  - [x] 2.1 Create TypeScript interfaces for all data models
    - Define SignalReport, TrainPosition, Route, and SignalCluster interfaces
    - Implement validation schemas using Zod or similar library
    - Create data factory functions for testing
    - _Requirements: 2.5, 6.1, 6.2_

  - [x] 2.2 Write property test for data model validation
    - **Property 5: Data Anonymization**
    - **Validates: Requirements 2.5, 7.2**

  - [x] 2.3 Set up MongoDB schemas and indexes
    - Create MongoDB collections with appropriate indexes for signal clustering
    - Implement data retention policies with TTL indexes
    - Set up aggregation pipelines for signal processing
    - _Requirements: 8.1, 8.4, 7.6_

  - [x] 2.4 Write property test for data retention
    - **Property 16: Data Retention**
    - **Validates: Requirements 7.6**

- [x] 3. Build REST API endpoints
  - [x] 3.1 Implement Express server with middleware
    - Set up Express server with CORS, rate limiting, and security middleware
    - Implement request validation and error handling
    - Configure HTTPS and security headers
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 7.1_

  - [x] 3.2 Create route and station endpoints
    - Implement GET /routes endpoint with route data retrieval
    - Implement GET /stations/:routeId endpoint with station filtering
    - Add route data seeding for major Indian metro cities
    - _Requirements: 9.1, 9.2, 1.4_

  - [x] 3.3 Write unit tests for API endpoints
    - Test route and station endpoints with various inputs
    - Test error handling and validation scenarios
    - _Requirements: 9.1, 9.2_

  - [x] 3.4 Implement signal reporting endpoint
    - Create POST /signal/report endpoint with data validation
    - Implement signal data anonymization before storage
    - Add rate limiting and abuse prevention
    - _Requirements: 9.3, 2.5, 7.2_

  - [x] 3.5 Write property test for API input validation
    - **Property 17: API Input Validation**
    - **Validates: Requirements 9.6**

  - [x] 3.6 Create live train positions endpoint
    - Implement GET /trains/live endpoint with route filtering
    - Add Redis caching for performance optimization
    - _Requirements: 9.4, 8.2_

  - [x] 3.7 Write property test for API response performance
    - **Property 20: API Response Performance**
    - **Validates: Requirements 10.5**

- [x] 4. Checkpoint - Ensure API tests pass
  - Ensure all API tests pass, ask the user if questions arise.

- [x] 5. Implement WebSocket real-time communication
  - [x] 5.1 Set up Socket.IO server with Redis adapter
    - Configure Socket.IO server with Redis pub/sub for scaling
    - Implement room-based message routing for metro routes
    - Add connection management and heartbeat mechanisms
    - _Requirements: 4.1, 4.2, 8.5_

  - [x] 5.2 Write property test for route room management
    - **Property 9: Route Room Management**
    - **Validates: Requirements 4.2**

  - [x] 5.3 Implement WebSocket event handlers
    - Create newSignalReport event handler for client signal submissions
    - Create trainUpdate event broadcaster for position updates
    - Add connection resilience and automatic reconnection
    - _Requirements: 9.5, 4.4, 4.5_

  - [x] 5.4 Write property test for targeted broadcasting
    - **Property 2: Targeted Broadcasting**
    - **Validates: Requirements 1.2, 4.3**

  - [x] 5.5 Write property test for connection resilience
    - **Property 10: Connection Resilience**
    - **Validates: Requirements 4.4, 4.5**

  - [x] 5.6 Write property test for concurrent connection handling
    - **Property 18: Concurrent Connection Handling**
    - **Validates: Requirements 10.1**

- [ ] 6. Build signal processing and inference engine
  - [ ] 6.1 Implement signal clustering algorithm
    - Create time-window based signal grouping logic
    - Implement signal aggregation and pattern extraction
    - Add confidence scoring for signal clusters
    - _Requirements: 6.1, 6.2_

  - [ ] 6.2 Write property test for signal clustering
    - **Property 12: Signal Clustering**
    - **Validates: Requirements 6.1, 6.2**

  - [ ] 6.3 Create train position inference logic
    - Implement cell tower sequence matching against route segments
    - Add accelerometer pattern analysis for station detection
    - Create probabilistic position calculation with GPS calibration
    - _Requirements: 6.3, 6.4, 6.5, 6.6_

  - [ ] 6.4 Write property test for position inference
    - **Property 13: Position Inference**
    - **Validates: Requirements 6.3, 6.4, 6.5, 6.6**

  - [ ] 6.5 Implement ETA calculation engine
    - Create ETA computation based on historical travel times
    - Add real-time ETA updates for approaching trains
    - Implement accuracy tracking and confidence scoring
    - _Requirements: 1.3, 1.5, 6.5_

  - [ ] 6.6 Write property test for ETA accuracy
    - **Property 3: ETA Accuracy**
    - **Validates: Requirements 1.3**

  - [ ] 6.7 Create background processing pipeline
    - Implement scheduled signal processing jobs
    - Add train position update broadcasting via WebSocket
    - Create monitoring and alerting for processing failures
    - _Requirements: 1.1, 1.2, 10.4_

  - [ ] 6.8 Write property test for signal processing performance
    - **Property 1: Signal Processing Performance**
    - **Validates: Requirements 1.1, 10.4**

- [ ] 7. Checkpoint - Ensure backend processing tests pass
  - Ensure all backend processing tests pass, ask the user if questions arise.

- [ ] 8. Build PWA frontend foundation
  - [ ] 8.1 Set up Next.js PWA configuration
    - Configure Next.js with PWA plugin and service worker
    - Set up web app manifest for installability
    - Implement offline caching strategies for static assets
    - _Requirements: 3.1, 3.5_

  - [ ] 8.2 Write unit tests for PWA functionality
    - Test service worker registration and offline capabilities
    - Test install prompt functionality
    - _Requirements: 3.1, 3.5_

  - [ ] 8.3 Create responsive mobile-first UI components
    - Build header, navigation, and layout components
    - Implement loading states and error boundaries
    - Add offline status indicators and connectivity feedback
    - _Requirements: 3.2, 3.4_

  - [ ] 8.4 Write property test for PWA performance
    - **Property 7: PWA Performance**
    - **Validates: Requirements 3.2**

  - [ ] 8.5 Implement data consent and privacy UI
    - Create consent modal with clear data usage explanation
    - Implement opt-in/opt-out controls for sensor data sharing
    - Add privacy policy and data handling information
    - _Requirements: 2.7, 7.3, 7.4_

  - [ ] 8.6 Write property test for consent enforcement
    - **Property 6: Consent Enforcement**
    - **Validates: Requirements 2.7**

- [ ] 9. Implement sensor data collection
  - [ ] 9.1 Create sensor access and data collection module
    - Implement cell tower data collection via Network Information API
    - Add Wi-Fi scanning capabilities where available
    - Create accelerometer and gyroscope data sampling
    - Add occasional GPS burst collection for calibration
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [ ] 9.2 Write property test for sensor data collection
    - **Property 4: Sensor Data Collection**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.6**

  - [ ] 9.3 Implement client-side data anonymization
    - Add data anonymization before transmission
    - Implement sampling rate limiting and debouncing
    - Create battery optimization strategies
    - _Requirements: 2.5, 2.6, 10.3_

  - [ ] 9.4 Write property test for client-side debouncing
    - **Property 19: Client-side Debouncing**
    - **Validates: Requirements 10.3**

  - [ ] 9.5 Create signal reporting client
    - Implement WebSocket client for real-time signal submission
    - Add offline queueing and sync when connection restored
    - Create error handling for sensor access failures
    - _Requirements: 4.1, 4.5_

  - [ ] 9.6 Write property test for opt-out enforcement
    - **Property 14: Opt-out Enforcement**
    - **Validates: Requirements 7.4**

- [ ] 10. Build interactive map interface
  - [ ] 10.1 Set up Leaflet.js mapping component
    - Configure Leaflet with custom tiles optimized for metro routes
    - Implement responsive map controls for mobile devices
    - Add route and station visualization layers
    - _Requirements: 5.1, 5.4, 5.5_

  - [ ] 10.2 Write unit tests for map functionality
    - Test map initialization and tile loading
    - Test zoom and pan controls
    - _Requirements: 5.1, 5.4, 5.5_

  - [ ] 10.3 Implement real-time train markers
    - Create train position markers with live updates
    - Add ETA display on marker interaction
    - Implement smooth marker transitions and animations
    - _Requirements: 5.2, 5.3_

  - [ ] 10.4 Write property test for map marker display
    - **Property 11: Map Marker Display**
    - **Validates: Requirements 5.2, 5.3**

  - [ ] 10.5 Add route selection and filtering
    - Implement route selection UI with real-time room joining
    - Add route-specific data filtering and display
    - Create route switching with WebSocket room management
    - _Requirements: 4.2, 5.1_

- [ ] 11. Implement offline functionality and caching
  - [ ] 11.1 Create offline data caching strategy
    - Implement service worker caching for essential map data
    - Add route and station data offline storage
    - Create cache management and update strategies
    - _Requirements: 3.3, 3.4_

  - [ ] 11.2 Write property test for offline functionality
    - **Property 8: Offline Functionality**
    - **Validates: Requirements 3.3, 3.4**

  - [ ] 11.3 Add offline signal queueing
    - Implement local storage for offline signal reports
    - Create background sync for queued data when online
    - Add offline status indicators and user feedback
    - _Requirements: 3.4, 4.5_

- [ ] 12. Integrate real-time communication frontend
  - [ ] 12.1 Connect frontend to WebSocket server
    - Implement Socket.IO client with automatic reconnection
    - Add real-time train position updates to map
    - Create WebSocket event handling for all client events
    - _Requirements: 4.1, 4.4, 4.5_

  - [ ] 12.2 Implement live data synchronization
    - Connect sensor data collection to WebSocket signal reporting
    - Add real-time ETA updates and train position tracking
    - Create data consistency between cached and live data
    - _Requirements: 1.2, 1.5, 4.3_

- [ ] 13. Add privacy and security features
  - [ ] 13.1 Implement data aggregation privacy measures
    - Add server-side signal data aggregation before indexing
    - Implement automatic data purging based on retention policies
    - Create privacy-preserving analytics and monitoring
    - _Requirements: 7.5, 7.6_

  - [ ] 13.2 Write property test for data aggregation privacy
    - **Property 15: Data Aggregation Privacy**
    - **Validates: Requirements 7.5**

  - [ ] 13.3 Add security hardening
    - Implement comprehensive input validation and sanitization
    - Add rate limiting and DDoS protection
    - Create security monitoring and alerting
    - _Requirements: 7.1, 9.6_

- [ ] 14. Performance optimization and scaling
  - [ ] 14.1 Implement CDN and static asset optimization
    - Configure CDN for static asset delivery
    - Add asset compression and optimization
    - Implement lazy loading for map tiles and components
    - _Requirements: 10.2_

  - [ ] 14.2 Add performance monitoring and optimization
    - Implement application performance monitoring
    - Add database query optimization and indexing
    - Create load balancing and auto-scaling configuration
    - _Requirements: 10.1, 10.5_

- [ ] 15. Final integration and testing
  - [ ] 15.1 End-to-end integration testing
    - Test complete user journey from consent to live tracking
    - Verify cross-browser compatibility (iOS Safari, Android Chrome)
    - Test PWA installation and offline functionality
    - _Requirements: 3.6_

  - [ ] 15.2 Write integration tests for complete system
    - Test signal collection → processing → position inference → broadcasting flow
    - Test error handling and recovery scenarios
    - _Requirements: 1.1, 1.2, 1.3_

  - [ ] 15.3 Performance and load testing
    - Test concurrent user load and WebSocket connection handling
    - Verify signal processing performance under high volume
    - Test system behavior during peak usage scenarios
    - _Requirements: 10.1, 10.4, 10.5_

- [ ] 16. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at key milestones
- Property tests validate universal correctness properties using Fast-check
- Unit tests validate specific examples and integration points
- The implementation follows a backend-first approach to establish solid infrastructure
- Real-time features are integrated progressively to ensure system stability