import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import { connectMongoDB } from './config/database';
import { connectRedis } from './config/redis';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { generalLimiter, securityHeaders, sanitizeRequest, httpsRedirect } from './middleware/security';
import { seedRoutes } from './utils/seedData';
import { webSocketService } from './services/websocket';

// Import route handlers
import routesRouter from './routes/routes';
import stationsRouter from './routes/stations';
import signalsRouter from './routes/signals';
import trainsRouter from './routes/trains';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Security middleware (applied first)
app.use(httpsRedirect);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "wss:", "ws:"],
    },
  },
}));
app.use(securityHeaders);

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Request parsing and sanitization
app.use(express.json({ limit: '1mb' })); // Reduced from 10mb for security
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeRequest);

// Rate limiting
app.use(generalLimiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// API routes
app.use('/api/routes', routesRouter);
app.use('/api/stations', stationsRouter);
app.use('/api/signal', signalsRouter);
app.use('/api/trains', trainsRouter);

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Initialize database connections
async function initializeConnections() {
  try {
    await connectMongoDB();
    await connectRedis();
    console.log('Database connections established');
    
    // Seed route data for major Indian metro cities
    if (process.env.SEED_DATA !== 'false') {
      await seedRoutes();
    }
  } catch (error) {
    console.error('Failed to establish database connections:', error);
    process.exit(1);
  }
}

// Start server
const PORT = process.env.PORT || 3001;

async function startServer() {
  await initializeConnections();
  
  // Initialize WebSocket service
  webSocketService.setupSocketIO(io);
  
  server.listen(PORT, () => {
    console.log(`Metro Tracker Backend running on port ${PORT}`);
  });
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});

if (require.main === module) {
  startServer().catch(console.error);
}

export { app, server, io };