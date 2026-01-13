import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { getRedisPublisher, getRedisSubscriber } from '../config/redis';
import { SignalReport } from '../types';

export interface WebSocketService {
  setupSocketIO(io: Server): void;
  broadcastTrainUpdate(routeId: string, trainUpdate: any): void;
  getConnectedClientsCount(routeId?: string): Promise<number>;
  handleSignalReportProcessing(signalReport: SignalReport): Promise<void>;
}

class WebSocketServiceImpl implements WebSocketService {
  private io: Server | null = null;
  private connectedClients = new Map<string, Set<string>>(); // routeId -> Set of socketIds
  private clientHeartbeats = new Map<string, NodeJS.Timeout>(); // socketId -> timeout
  private readonly HEARTBEAT_INTERVAL = 30000; // 30 seconds
  private readonly HEARTBEAT_TIMEOUT = 60000; // 60 seconds

  setupSocketIO(io: Server): void {
    this.io = io;
    
    // Configure Redis adapter for scaling across multiple server instances
    const pubClient = getRedisPublisher();
    const subClient = getRedisSubscriber();
    
    io.adapter(createAdapter(pubClient, subClient));
    
    // Configure Socket.IO server options for connection resilience
    io.engine.generateId = () => {
      return `socket_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    };
    
    // Connection handling
    io.on('connection', (socket: Socket) => {
      console.log(`Client connected: ${socket.id} from ${socket.handshake.address}`);
      
      // Initialize heartbeat for this client
      this.initializeHeartbeat(socket);
      
      // Handle route room joining
      socket.on('joinRoute', (routeId: string) => {
        this.handleJoinRoute(socket, routeId);
      });
      
      // Handle route room leaving
      socket.on('leaveRoute', (routeId: string) => {
        this.handleLeaveRoute(socket, routeId);
      });
      
      // Handle signal report submission with enhanced processing
      socket.on('newSignalReport', async (data: SignalReport) => {
        await this.handleSignalReport(socket, data);
      });
      
      // Handle disconnection with cleanup
      socket.on('disconnect', (reason: string) => {
        console.log(`Client disconnected: ${socket.id}, reason: ${reason}`);
        this.handleDisconnection(socket);
      });
      
      // Enhanced heartbeat mechanism
      socket.on('ping', () => {
        socket.emit('pong', { timestamp: Date.now() });
        this.resetHeartbeat(socket);
      });
      
      // Handle client heartbeat response
      socket.on('heartbeat', () => {
        this.resetHeartbeat(socket);
      });
      
      // Handle connection errors
      socket.on('error', (error: Error) => {
        console.error(`Socket error for ${socket.id}:`, error);
        // Don't disconnect on error, let client handle reconnection
      });
      
      // Send welcome message with connection info
      socket.emit('connected', {
        socketId: socket.id,
        timestamp: Date.now(),
        serverVersion: process.env.npm_package_version || '1.0.0'
      });
    });
    
    console.log('Socket.IO server configured with Redis adapter and connection resilience');
  }
  
  private initializeHeartbeat(socket: Socket): void {
    // Set up heartbeat timeout
    const heartbeatTimeout = setTimeout(() => {
      console.log(`Heartbeat timeout for client ${socket.id}, disconnecting`);
      socket.disconnect(true);
    }, this.HEARTBEAT_TIMEOUT);
    
    this.clientHeartbeats.set(socket.id, heartbeatTimeout);
    
    // Send initial heartbeat request
    socket.emit('heartbeatRequest');
  }
  
  private resetHeartbeat(socket: Socket): void {
    // Clear existing timeout
    const existingTimeout = this.clientHeartbeats.get(socket.id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }
    
    // Set new timeout
    const heartbeatTimeout = setTimeout(() => {
      console.log(`Heartbeat timeout for client ${socket.id}, disconnecting`);
      socket.disconnect(true);
    }, this.HEARTBEAT_TIMEOUT);
    
    this.clientHeartbeats.set(socket.id, heartbeatTimeout);
  }
  
  private handleJoinRoute(socket: Socket, routeId: string): void {
    if (!routeId || typeof routeId !== 'string') {
      socket.emit('error', { 
        message: 'Invalid route ID',
        code: 'INVALID_ROUTE_ID',
        timestamp: Date.now()
      });
      return;
    }
    
    // Validate route ID format
    if (!/^[a-zA-Z0-9\-_]+$/.test(routeId.trim()) || routeId.trim().length < 3) {
      socket.emit('error', { 
        message: 'Route ID must be alphanumeric and at least 3 characters',
        code: 'INVALID_ROUTE_FORMAT',
        timestamp: Date.now()
      });
      return;
    }
    
    const cleanRouteId = routeId.trim();
    
    // Leave any existing route rooms
    this.leaveAllRoutes(socket);
    
    // Join the new route room
    socket.join(`route:${cleanRouteId}`);
    
    // Track client in route
    if (!this.connectedClients.has(cleanRouteId)) {
      this.connectedClients.set(cleanRouteId, new Set());
    }
    this.connectedClients.get(cleanRouteId)!.add(socket.id);
    
    console.log(`Client ${socket.id} joined route: ${cleanRouteId}`);
    socket.emit('routeJoined', { 
      routeId: cleanRouteId,
      timestamp: Date.now()
    });
    
    // Send current client count to the route room
    const clientCount = this.connectedClients.get(cleanRouteId)?.size || 0;
    this.io?.to(`route:${cleanRouteId}`).emit('routeStats', { 
      routeId: cleanRouteId, 
      connectedClients: clientCount,
      timestamp: Date.now()
    });
  }
  
  private handleLeaveRoute(socket: Socket, routeId: string): void {
    if (!routeId || typeof routeId !== 'string') {
      return;
    }
    
    const cleanRouteId = routeId.trim();
    socket.leave(`route:${cleanRouteId}`);
    
    // Remove client from route tracking
    const routeClients = this.connectedClients.get(cleanRouteId);
    if (routeClients) {
      routeClients.delete(socket.id);
      if (routeClients.size === 0) {
        this.connectedClients.delete(cleanRouteId);
      }
    }
    
    console.log(`Client ${socket.id} left route: ${cleanRouteId}`);
    socket.emit('routeLeft', { 
      routeId: cleanRouteId,
      timestamp: Date.now()
    });
    
    // Send updated client count to the route room
    const clientCount = this.connectedClients.get(cleanRouteId)?.size || 0;
    this.io?.to(`route:${cleanRouteId}`).emit('routeStats', { 
      routeId: cleanRouteId, 
      connectedClients: clientCount,
      timestamp: Date.now()
    });
  }
  
  private leaveAllRoutes(socket: Socket): void {
    // Remove socket from all route tracking
    for (const [routeId, clients] of this.connectedClients.entries()) {
      if (clients.has(socket.id)) {
        clients.delete(socket.id);
        socket.leave(`route:${routeId}`);
        
        // Clean up empty route sets
        if (clients.size === 0) {
          this.connectedClients.delete(routeId);
        } else {
          // Send updated client count
          this.io?.to(`route:${routeId}`).emit('routeStats', { 
            routeId, 
            connectedClients: clients.size,
            timestamp: Date.now()
          });
        }
      }
    }
  }
  
  private async handleSignalReport(socket: Socket, data: SignalReport): Promise<void> {
    try {
      // Enhanced validation
      if (!data || typeof data !== 'object') {
        socket.emit('error', { 
          message: 'Invalid signal report data format',
          code: 'INVALID_DATA_FORMAT',
          timestamp: Date.now()
        });
        return;
      }
      
      if (!data.routeId || typeof data.routeId !== 'string' || data.routeId.trim().length < 3) {
        socket.emit('error', { 
          message: 'Invalid or missing route ID',
          code: 'INVALID_ROUTE_ID',
          timestamp: Date.now()
        });
        return;
      }
      
      if (!data.timestamp || !(data.timestamp instanceof Date || typeof data.timestamp === 'string')) {
        socket.emit('error', { 
          message: 'Invalid or missing timestamp',
          code: 'INVALID_TIMESTAMP',
          timestamp: Date.now()
        });
        return;
      }
      
      // Ensure timestamp is a Date object
      const signalReport: SignalReport = {
        ...data,
        timestamp: data.timestamp instanceof Date ? data.timestamp : new Date(data.timestamp)
      };
      
      // Emit acknowledgment to sender
      socket.emit('signalReportAck', { 
        timestamp: signalReport.timestamp,
        status: 'received',
        reportId: `${socket.id}_${Date.now()}`,
        serverTimestamp: Date.now()
      });
      
      // Process signal report
      await this.handleSignalReportProcessing(signalReport);
      
      console.log(`Signal report processed from ${socket.id} for route ${signalReport.routeId}`);
      
    } catch (error) {
      console.error('Error handling signal report:', error);
      socket.emit('error', { 
        message: 'Failed to process signal report',
        code: 'PROCESSING_ERROR',
        timestamp: Date.now()
      });
    }
  }
  
  async handleSignalReportProcessing(signalReport: SignalReport): Promise<void> {
    // This method will be enhanced in task 6 when we implement the inference engine
    // For now, we'll just log and store the signal report
    
    try {
      // TODO: Store signal report in database
      // TODO: Add to signal clustering queue
      // TODO: Trigger inference engine processing
      
      console.log('Signal report queued for processing:', {
        routeId: signalReport.routeId,
        timestamp: signalReport.timestamp,
        hasGPS: !!signalReport.gpsData,
        hasCellTower: !!signalReport.cellTowerData,
        hasWifi: !!signalReport.wifiData,
        hasAccelerometer: !!signalReport.accelerometerData
      });
      
    } catch (error) {
      console.error('Error processing signal report:', error);
      throw error;
    }
  }
  
  private handleDisconnection(socket: Socket): void {
    // Clean up heartbeat timeout
    const heartbeatTimeout = this.clientHeartbeats.get(socket.id);
    if (heartbeatTimeout) {
      clearTimeout(heartbeatTimeout);
      this.clientHeartbeats.delete(socket.id);
    }
    
    // Clean up client from all route tracking
    this.leaveAllRoutes(socket);
  }
  
  broadcastTrainUpdate(routeId: string, trainUpdate: any): void {
    if (!this.io) {
      console.error('Socket.IO server not initialized');
      return;
    }
    
    // Add timestamp to train update
    const enhancedUpdate = {
      ...trainUpdate,
      serverTimestamp: Date.now()
    };
    
    // Broadcast to all clients in the route room
    this.io.to(`route:${routeId}`).emit('trainUpdate', enhancedUpdate);
    
    console.log(`Train update broadcasted to route ${routeId}:`, enhancedUpdate);
  }
  
  async getConnectedClientsCount(routeId?: string): Promise<number> {
    if (!this.io) {
      return 0;
    }
    
    if (routeId) {
      return this.connectedClients.get(routeId)?.size || 0;
    }
    
    // Return total connected clients across all routes
    let total = 0;
    for (const clients of this.connectedClients.values()) {
      total += clients.size;
    }
    return total;
  }
}

// Singleton instance
export const webSocketService = new WebSocketServiceImpl();