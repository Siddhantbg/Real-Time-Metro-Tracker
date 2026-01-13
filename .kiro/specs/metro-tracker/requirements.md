# Requirements Document

## Introduction

The India Real-Time Metro Tracker is a crowd-sourced metro tracking web application optimized for instant mobile access and live data without relying on official backend APIs. The system infers live train location and ETA by collecting and aggregating anonymous signals from users' mobile browsers, including cell tower IDs, signal strength, Wi-Fi fingerprints, accelerometer patterns, and occasional GPS data.

## Glossary

- **System**: The complete India Real-Time Metro Tracker application
- **Mobile_Probe**: A user's mobile device that contributes anonymous sensor data
- **Signal_Report**: Anonymous sensor data packet sent from mobile devices
- **Inference_Engine**: Backend component that processes signals to determine train positions
- **Route_Room**: WebSocket room for users tracking a specific metro route
- **ETA**: Estimated Time of Arrival for trains at stations
- **PWA**: Progressive Web App with offline capabilities
- **Signal_Cluster**: Aggregated sensor data grouped by time and location patterns

## Requirements

### Requirement 1: Real-Time Train Tracking

**User Story:** As a metro commuter, I want to see live train positions and ETAs on a map, so that I can plan my journey effectively without waiting at stations.

#### Acceptance Criteria

1. WHEN sufficient signal reports are received from a metro line, THE System SHALL infer train positions within 30 seconds
2. WHEN train positions are updated, THE System SHALL broadcast updates to all connected clients on that route within 2 seconds
3. WHEN displaying train positions, THE System SHALL show estimated arrival times with ±2 minute accuracy for high-traffic routes
4. THE System SHALL maintain live tracking across all major Indian metro cities (Delhi, Chennai, Hyderabad, Bangalore, Mumbai)
5. WHEN a train approaches a station, THE System SHALL update the ETA every 10 seconds based on latest signal clusters

### Requirement 2: Crowd-Sourced Signal Collection

**User Story:** As a mobile user, I want to contribute anonymous sensor data while using the app, so that the system can track trains without requiring official APIs.

#### Acceptance Criteria

1. WHEN a user opts in to data sharing, THE System SHALL collect cell tower identifiers from the mobile browser
2. WHEN Wi-Fi scanning is available and consented, THE System SHALL capture Wi-Fi SSIDs and signal strength data
3. WHEN motion sensors are accessible, THE System SHALL sample accelerometer and gyroscope patterns to detect train movement
4. WHEN GPS is available and reliable, THE System SHALL capture occasional GPS bursts for position calibration
5. THE System SHALL anonymize all signal data before transmission, removing any personal identifiers
6. WHEN collecting sensor data, THE System SHALL limit sampling frequency to minimize battery drain
7. THE System SHALL require explicit user consent before accessing any device sensors

### Requirement 3: Progressive Web Application

**User Story:** As a mobile user, I want to access the metro tracker instantly from my browser and use it offline, so that I can track trains even with poor connectivity.

#### Acceptance Criteria

1. THE System SHALL implement PWA capabilities with service workers for offline functionality
2. WHEN a user visits the app, THE System SHALL load the interface within 3 seconds on 3G connections
3. THE System SHALL cache essential map data and route information for offline access
4. WHEN offline, THE System SHALL display cached train positions and show connectivity status
5. THE System SHALL provide an install prompt for users to add the app to their home screen
6. THE System SHALL work seamlessly across iOS Safari and Android Chrome browsers

### Requirement 4: Real-Time Communication

**User Story:** As a user tracking trains, I want to receive instant updates about train positions, so that I get the most current information available.

#### Acceptance Criteria

1. THE System SHALL establish WebSocket connections using Socket.IO for real-time communication
2. WHEN a user selects a metro route, THE System SHALL join them to the appropriate route room
3. WHEN train positions are updated, THE System SHALL broadcast only to users in relevant route rooms
4. THE System SHALL maintain persistent connections and automatically reconnect on network interruptions
5. WHEN connection is lost, THE System SHALL display offline status and queue updates for reconnection

### Requirement 5: Interactive Map Interface

**User Story:** As a user, I want to see train positions on an interactive map with metro stations, so that I can visualize the entire route and plan accordingly.

#### Acceptance Criteria

1. THE System SHALL display metro routes and stations using Leaflet.js mapping library
2. WHEN train positions are available, THE System SHALL show live train markers on the map
3. WHEN a user taps a train marker, THE System SHALL display ETA information for upcoming stations
4. THE System SHALL allow users to zoom and pan the map to explore different metro lines
5. THE System SHALL use custom map tiles optimized for mobile viewing and metro route visibility

### Requirement 6: Signal Processing and Inference

**User Story:** As the system operator, I want to process crowd-sourced signals to accurately infer train positions, so that users receive reliable tracking information.

#### Acceptance Criteria

1. WHEN signal reports are received, THE Inference_Engine SHALL group them into time-based clusters (10-30 second windows)
2. WHEN sufficient signals are clustered, THE Inference_Engine SHALL match patterns against known route sequences
3. WHEN cell tower sequences are detected, THE Inference_Engine SHALL correlate them with metro line segments
4. WHEN accelerometer patterns indicate station stops, THE Inference_Engine SHALL use this data to refine position estimates
5. THE Inference_Engine SHALL compute probabilistic train positions and ETAs based on historical travel times
6. WHEN GPS data is available, THE Inference_Engine SHALL use it to calibrate and improve position accuracy

### Requirement 7: Data Privacy and Security

**User Story:** As a privacy-conscious user, I want assurance that my personal data is protected while contributing to the tracking system, so that I can use the app without privacy concerns.

#### Acceptance Criteria

1. THE System SHALL encrypt all data transmissions using HTTPS and WSS protocols
2. WHEN storing signal data, THE System SHALL remove all personal identifiers including IP addresses and device IDs
3. THE System SHALL present a clear consent modal explaining data usage before collecting any sensor information
4. WHEN a user opts out, THE System SHALL immediately stop collecting sensor data from their device
5. THE System SHALL aggregate signal data before indexing to prevent individual user tracking
6. THE System SHALL implement data retention policies to automatically purge old signal reports

### Requirement 8: Backend Data Management

**User Story:** As a system administrator, I want robust data storage and caching for signal processing and real-time updates, so that the system can handle high user loads efficiently.

#### Acceptance Criteria

1. THE System SHALL use MongoDB to store crowd-sourced signal data and route information
2. THE System SHALL use Redis for caching recent train positions and serving as a Pub/Sub hub
3. WHEN processing signals, THE System SHALL maintain pre-loaded route maps and station sequences for all supported metro cities
4. THE System SHALL implement database indexing for efficient signal clustering and retrieval
5. THE System SHALL use Redis Pub/Sub to scale real-time updates across multiple server instances

### Requirement 9: API and WebSocket Interface

**User Story:** As a frontend developer, I want well-defined APIs and WebSocket events, so that I can integrate with the backend services effectively.

#### Acceptance Criteria

1. THE System SHALL provide GET /routes endpoint to retrieve available metro routes
2. THE System SHALL provide GET /stations/:routeId endpoint to get stations for a specific route
3. THE System SHALL provide POST /signal/report endpoint to receive anonymized signal data
4. THE System SHALL provide GET /trains/live endpoint with route filtering for current train positions
5. THE System SHALL implement WebSocket events for newSignalReport (client to server) and trainUpdate (server to client)
6. THE System SHALL validate all API inputs and return appropriate error responses for invalid requests

### Requirement 10: Performance and Scalability

**User Story:** As a user in a high-traffic metro system, I want the app to perform well even when many people are using it simultaneously, so that I get reliable service during peak hours.

#### Acceptance Criteria

1. THE System SHALL handle concurrent WebSocket connections for at least 10,000 users per metro route
2. WHEN serving static assets, THE System SHALL use CDN distribution for optimal loading speeds
3. THE System SHALL implement client-side debouncing to limit signal report frequency and reduce server load
4. THE System SHALL process signal clusters and update train positions within 30 seconds of receiving sufficient data
5. THE System SHALL maintain sub-3-second response times for API endpoints under normal load conditions