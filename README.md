# Metro Tracker - India Real-Time Metro Tracking

A crowd-sourced Progressive Web Application for real-time metro train tracking across Indian cities without relying on official APIs.

## Architecture

This is a monorepo containing:
- **Backend**: Express.js API server with Socket.IO for real-time communication
- **Frontend**: Next.js Progressive Web App with offline capabilities

## Features

- Real-time train position tracking using crowd-sourced sensor data
- Progressive Web App with offline functionality
- Interactive map interface with live train markers
- Anonymous sensor data collection (cell towers, Wi-Fi, accelerometer, GPS)
- WebSocket-based real-time communication
- Privacy-focused data handling with automatic anonymization

## Tech Stack

### Backend
- Node.js with Express.js
- Socket.IO for real-time communication
- MongoDB for data storage
- Redis for caching and pub/sub
- TypeScript for type safety

### Frontend
- Next.js with React
- Progressive Web App capabilities
- Leaflet.js for interactive maps
- Socket.IO client for real-time updates
- TypeScript for type safety

## Getting Started

### Prerequisites
- Node.js 18+ and npm 9+
- MongoDB instance
- Redis instance

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   cp packages/backend/.env.example packages/backend/.env
   cp packages/frontend/.env.example packages/frontend/.env
   ```

4. Update the environment files with your database URLs and configuration

### Development

Start both frontend and backend in development mode:
```bash
npm run dev
```

Or start them individually:
```bash
# Backend only
npm run dev:backend

# Frontend only
npm run dev:frontend
```

### Testing

Run all tests:
```bash
npm test
```

Run unit tests only:
```bash
npm run test:unit
```

Run property-based tests only:
```bash
npm run test:property
```

### Building for Production

```bash
npm run build
```

## Project Structure

```
metro-tracker/
├── packages/
│   ├── backend/          # Express.js API server
│   │   ├── src/
│   │   │   ├── config/   # Database and Redis configuration
│   │   │   ├── test/     # Test setup and utilities
│   │   │   └── index.ts  # Main server entry point
│   │   └── package.json
│   └── frontend/         # Next.js PWA
│       ├── src/
│       │   ├── app/      # Next.js app directory
│       │   └── test/     # Test setup and utilities
│       ├── public/       # Static assets and PWA manifest
│       └── package.json
├── package.json          # Root package.json with workspaces
└── README.md
```

## Contributing

1. Follow the existing code style and conventions
2. Write tests for new functionality
3. Ensure all tests pass before submitting
4. Update documentation as needed

## License

This project is licensed under the MIT License.