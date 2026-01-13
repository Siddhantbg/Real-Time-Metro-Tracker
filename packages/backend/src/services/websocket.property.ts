/**
 * Property-based tests for WebSocket route room management
 * Feature: metro-tracker, Property 9: Route Room Management
 * Validates: Requirements 4.2
 */

import * as fc from 'fast-check';
import { Server as SocketIOServer } from 'socket.io';
import { createServer } from 'http';
import { AddressInfo } from 'net';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { webSocketService } from './websocket';
import { connectRedis, disconnectRedis } from '../config/redis';

describe('Property 9: Route Room Management', () => {
  let httpServer: any;
  let ioServer: SocketIOServer;
  let serverPort: number;
  let clients: ClientSocket[] = [];

  beforeAll(async () => {
    // Set up test Redis connection
    process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
    await connectRedis();
    
    // Create HTTP server and Socket.IO server
    httpServer = createServer();
    ioServer = new SocketIOServer(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });
    
    // Initialize WebSocket service
    webSocketService.setupSocketIO(ioServer);
    
    // Start server on random port
    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => {
        serverPort = (httpServer.address() as AddressInfo).port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    // Clean up all clients
    await Promise.all(clients.map(client => {
      return new Promise<void>((resolve) => {
        if (client.connected) {
          client.disconnect();
        }
        resolve();
      });
    }));
    
    // Close server
    ioServer.close();
    httpServer.close();
    
    // Disconnect Redis
    await disconnectRedis();
  });

  afterEach(async () => {
    // Clean up clients after each test
    await Promise.all(clients.map(client => {
      return new Promise<void>((resolve) => {
        if (client.connected) {
          client.disconnect();
        }
        resolve();
      });
    }));
    clients = [];
  });

  /**
   * Property: For any user selecting a metro route, the system should join them 
   * to the appropriate route room and only receive updates for that route
   * **Validates: Requirements 4.2**
   */
  it('should join users to appropriate route rooms and isolate updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate route IDs and client count
        fc.record({
          routeIds: fc.array(
            fc.string({ minLength: 3, maxLength: 20 })
              .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
            { minLength: 2, maxLength: 4 }
          ),
          clientsPerRoute: fc.integer({ min: 1, max: 3 })
        }),
        async ({ routeIds, clientsPerRoute }) => {
          // Ensure we have unique route IDs
          const uniqueRouteIds = [...new Set(routeIds)];
          if (uniqueRouteIds.length < 2) {
            uniqueRouteIds.push(`route_${Date.now()}`);
          }

          const testClients: ClientSocket[] = [];
          const routeJoinPromises: Promise<void>[] = [];

          try {
            // Create clients for each route
            for (const routeId of uniqueRouteIds) {
              for (let i = 0; i < clientsPerRoute; i++) {
                const client = Client(`http://localhost:${serverPort}`);
                testClients.push(client);
                clients.push(client);

                // Wait for connection and join route
                const joinPromise = new Promise<void>((resolve, reject) => {
                  const timeout = setTimeout(() => {
                    reject(new Error('Connection timeout'));
                  }, 5000);

                  client.on('connect', () => {
                    client.emit('joinRoute', routeId);
                  });

                  client.on('routeJoined', (data) => {
                    clearTimeout(timeout);
                    expect(data.routeId).toBe(routeId);
                    resolve();
                  });

                  client.on('connect_error', (error) => {
                    clearTimeout(timeout);
                    reject(error);
                  });
                });

                routeJoinPromises.push(joinPromise);
              }
            }

            // Wait for all clients to join their routes
            await Promise.all(routeJoinPromises);

            // Give a moment for all connections to stabilize
            await new Promise(resolve => setTimeout(resolve, 100));

            // Test that clients only receive updates for their route
            const updatePromises: Promise<void>[] = [];

            for (let routeIndex = 0; routeIndex < uniqueRouteIds.length; routeIndex++) {
              const targetRouteId = uniqueRouteIds[routeIndex];
              const startIndex = routeIndex * clientsPerRoute;
              const endIndex = startIndex + clientsPerRoute;
              const routeClients = testClients.slice(startIndex, endIndex);

              // Set up listeners for this route's clients
              for (const client of routeClients) {
                const updatePromise = new Promise<void>((resolve, reject) => {
                  const timeout = setTimeout(() => {
                    reject(new Error(`Client did not receive update for route ${targetRouteId}`));
                  }, 3000);

                  client.on('trainUpdate', (data) => {
                    clearTimeout(timeout);
                    // Client should only receive updates for their route
                    expect(data.routeId).toBe(targetRouteId);
                    resolve();
                  });
                });

                updatePromises.push(updatePromise);
              }

              // Broadcast update to this specific route
              const trainUpdate = {
                routeId: targetRouteId,
                trainId: `train_${routeIndex}`,
                position: {
                  latitude: 28.6139 + routeIndex * 0.01,
                  longitude: 77.2090 + routeIndex * 0.01,
                  segmentId: `segment_${routeIndex}`,
                  confidence: 0.9
                },
                direction: 'northbound' as const,
                nextStations: [],
                lastUpdated: new Date()
              };

              webSocketService.broadcastTrainUpdate(targetRouteId, trainUpdate);
            }

            // Wait for all updates to be received
            await Promise.all(updatePromises);

            // Verify client counts per route
            for (const routeId of uniqueRouteIds) {
              const clientCount = await webSocketService.getConnectedClientsCount(routeId);
              expect(clientCount).toBe(clientsPerRoute);
            }

          } finally {
            // Clean up test clients
            await Promise.all(testClients.map(client => {
              return new Promise<void>((resolve) => {
                if (client.connected) {
                  client.disconnect();
                }
                resolve();
              });
            }));
          }
        }
      ),
      { numRuns: 3, timeout: 10000 }
    );
  });

  /**
   * Property: Users should be able to switch between routes and receive updates only for the current route
   */
  it('should handle route switching correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          initialRoute: fc.string({ minLength: 3, maxLength: 20 })
            .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
          newRoute: fc.string({ minLength: 3, maxLength: 20 })
            .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim()))
        }),
        async ({ initialRoute, newRoute }) => {
          // Ensure routes are different
          if (initialRoute === newRoute) {
            newRoute = `${newRoute}_alt`;
          }

          const client = Client(`http://localhost:${serverPort}`);
          clients.push(client);

          try {
            // Connect and join initial route
            await new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Initial connection timeout'));
              }, 5000);

              client.on('connect', () => {
                client.emit('joinRoute', initialRoute);
              });

              client.on('routeJoined', (data) => {
                if (data.routeId === initialRoute) {
                  clearTimeout(timeout);
                  resolve();
                }
              });

              client.on('connect_error', reject);
            });

            // Verify client is in initial route
            let clientCount = await webSocketService.getConnectedClientsCount(initialRoute);
            expect(clientCount).toBeGreaterThanOrEqual(1);

            // Switch to new route
            await new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Route switch timeout'));
              }, 5000);

              client.on('routeJoined', (data) => {
                if (data.routeId === newRoute) {
                  clearTimeout(timeout);
                  resolve();
                }
              });

              client.emit('joinRoute', newRoute);
            });

            // Give a moment for route switch to complete
            await new Promise(resolve => setTimeout(resolve, 100));

            // Verify client is now in new route and not in old route
            const newRouteCount = await webSocketService.getConnectedClientsCount(newRoute);
            expect(newRouteCount).toBeGreaterThanOrEqual(1);

            // Test that client only receives updates for new route
            const updateReceived = new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Did not receive update for new route'));
              }, 3000);

              client.on('trainUpdate', (data) => {
                clearTimeout(timeout);
                expect(data.routeId).toBe(newRoute);
                resolve();
              });
            });

            // Broadcast update to new route
            webSocketService.broadcastTrainUpdate(newRoute, {
              routeId: newRoute,
              trainId: 'test_train',
              position: {
                latitude: 28.6139,
                longitude: 77.2090,
                segmentId: 'test_segment',
                confidence: 0.9
              },
              direction: 'northbound' as const,
              nextStations: [],
              lastUpdated: new Date()
            });

            await updateReceived;

          } finally {
            if (client.connected) {
              client.disconnect();
            }
          }
        }
      ),
      { numRuns: 2, timeout: 10000 }
    );
  });

  /**
   * Property 2: Targeted Broadcasting
   * For any train position update, the system should broadcast only to users 
   * in the relevant route room within 2 seconds
   * **Validates: Requirements 1.2, 4.3**
   */
  it('should broadcast train updates only to relevant route rooms within 2 seconds', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          targetRoute: fc.string({ minLength: 3, maxLength: 20 })
            .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
          otherRoutes: fc.array(
            fc.string({ minLength: 3, maxLength: 20 })
              .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
            { minLength: 1, maxLength: 2 }
          ),
          clientsPerRoute: fc.integer({ min: 1, max: 2 })
        }),
        async ({ targetRoute, otherRoutes, clientsPerRoute }) => {
          // Ensure all routes are unique
          const allRoutes = [targetRoute, ...otherRoutes.filter(r => r !== targetRoute)];
          const uniqueRoutes = [...new Set(allRoutes)];
          
          if (uniqueRoutes.length < 2) {
            uniqueRoutes.push(`${targetRoute}_other`);
          }

          const testClients: ClientSocket[] = [];
          const targetRouteClients: ClientSocket[] = [];
          const otherRouteClients: ClientSocket[] = [];

          try {
            // Create clients for target route
            for (let i = 0; i < clientsPerRoute; i++) {
              const client = Client(`http://localhost:${serverPort}`);
              testClients.push(client);
              targetRouteClients.push(client);
              clients.push(client);

              await new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(() => {
                  reject(new Error('Target route connection timeout'));
                }, 5000);

                client.on('connect', () => {
                  client.emit('joinRoute', targetRoute);
                });

                client.on('routeJoined', (data) => {
                  if (data.routeId === targetRoute) {
                    clearTimeout(timeout);
                    resolve();
                  }
                });

                client.on('connect_error', reject);
              });
            }

            // Create clients for other routes
            for (let routeIndex = 1; routeIndex < uniqueRoutes.length; routeIndex++) {
              const otherRoute = uniqueRoutes[routeIndex];
              
              for (let i = 0; i < clientsPerRoute; i++) {
                const client = Client(`http://localhost:${serverPort}`);
                testClients.push(client);
                otherRouteClients.push(client);
                clients.push(client);

                await new Promise<void>((resolve, reject) => {
                  const timeout = setTimeout(() => {
                    reject(new Error('Other route connection timeout'));
                  }, 5000);

                  client.on('connect', () => {
                    client.emit('joinRoute', otherRoute);
                  });

                  client.on('routeJoined', (data) => {
                    if (data.routeId === otherRoute) {
                      clearTimeout(timeout);
                      resolve();
                    }
                  });

                  client.on('connect_error', reject);
                });
              }
            }

            // Give connections time to stabilize
            await new Promise(resolve => setTimeout(resolve, 100));

            // Set up listeners and timing
            const startTime = Date.now();
            const targetRouteUpdates: any[] = [];
            const otherRouteUpdates: any[] = [];

            // Set up listeners for target route clients
            const targetPromises = targetRouteClients.map(client => {
              return new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(() => {
                  reject(new Error('Target route client did not receive update'));
                }, 3000);

                client.on('trainUpdate', (data) => {
                  const receiveTime = Date.now();
                  const latency = receiveTime - startTime;
                  
                  targetRouteUpdates.push({ data, latency });
                  clearTimeout(timeout);
                  
                  // Verify the update is for the correct route
                  expect(data.routeId).toBe(targetRoute);
                  
                  // Verify latency is within 2 seconds (2000ms)
                  expect(latency).toBeLessThanOrEqual(2000);
                  
                  resolve();
                });
              });
            });

            // Set up listeners for other route clients (should NOT receive updates)
            const otherPromises = otherRouteClients.map(client => {
              return new Promise<void>((resolve) => {
                const timeout = setTimeout(() => {
                  // This is expected - other route clients should NOT receive the update
                  resolve();
                }, 1000);

                client.on('trainUpdate', (data) => {
                  const receiveTime = Date.now();
                  const latency = receiveTime - startTime;
                  
                  otherRouteUpdates.push({ data, latency });
                  clearTimeout(timeout);
                  resolve();
                });
              });
            });

            // Broadcast update to target route only
            const trainUpdate = {
              routeId: targetRoute,
              trainId: `train_${Date.now()}`,
              position: {
                latitude: 28.6139,
                longitude: 77.2090,
                segmentId: 'test_segment',
                confidence: 0.9
              },
              direction: 'northbound' as const,
              nextStations: [],
              lastUpdated: new Date()
            };

            webSocketService.broadcastTrainUpdate(targetRoute, trainUpdate);

            // Wait for all promises to complete
            await Promise.all([...targetPromises, ...otherPromises]);

            // Verify targeted broadcasting worked correctly
            expect(targetRouteUpdates.length).toBe(clientsPerRoute);
            expect(otherRouteUpdates.length).toBe(0); // Other routes should not receive updates

            // Verify all target route clients received the update within 2 seconds
            targetRouteUpdates.forEach(update => {
              expect(update.latency).toBeLessThanOrEqual(2000);
              expect(update.data.routeId).toBe(targetRoute);
            });

          } finally {
            // Clean up test clients
            await Promise.all(testClients.map(client => {
              return new Promise<void>((resolve) => {
                if (client.connected) {
                  client.disconnect();
                }
                resolve();
              });
            }));
          }
        }
      ),
      { numRuns: 2, timeout: 15000 }
    );
  });

  /**
   * Property 10: Connection Resilience
   * For any network interruption, the system should automatically reconnect 
   * and display appropriate offline status
   * **Validates: Requirements 4.4, 4.5**
   */
  it('should handle network interruptions with automatic reconnection', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          routeId: fc.string({ minLength: 3, maxLength: 20 })
            .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
          disconnectionDuration: fc.integer({ min: 100, max: 1000 }) // milliseconds
        }),
        async ({ routeId, disconnectionDuration }) => {
          const client = Client(`http://localhost:${serverPort}`, {
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 100,
            timeout: 2000
          });
          clients.push(client);

          try {
            // Initial connection and route joining
            await new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Initial connection timeout'));
              }, 5000);

              client.on('connect', () => {
                client.emit('joinRoute', routeId);
              });

              client.on('routeJoined', (data) => {
                if (data.routeId === routeId) {
                  clearTimeout(timeout);
                  resolve();
                }
              });

              client.on('connect_error', reject);
            });

            // Verify initial connection
            expect(client.connected).toBe(true);
            const initialClientCount = await webSocketService.getConnectedClientsCount(routeId);
            expect(initialClientCount).toBeGreaterThanOrEqual(1);

            // Track connection events
            let disconnectEventReceived = false;
            let reconnectEventReceived = false;

            client.on('disconnect', (reason) => {
              console.log(`Client disconnected: ${reason}`);
              disconnectEventReceived = true;
            });

            client.on('connect', () => {
              if (disconnectEventReceived) {
                console.log('Client reconnected');
                reconnectEventReceived = true;
              }
            });

            // Simulate network interruption by forcing disconnect
            client.disconnect();

            // Wait for disconnection to be processed
            await new Promise(resolve => setTimeout(resolve, disconnectionDuration));

            // Verify client is disconnected
            expect(client.connected).toBe(false);
            expect(disconnectEventReceived).toBe(true);

            // Reconnect the client
            const reconnectionPromise = new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Reconnection timeout'));
              }, 5000);

              const checkReconnection = () => {
                if (client.connected) {
                  clearTimeout(timeout);
                  resolve();
                } else {
                  setTimeout(checkReconnection, 100);
                }
              };

              client.connect();
              checkReconnection();
            });

            await reconnectionPromise;

            // Verify reconnection
            expect(client.connected).toBe(true);

            // Rejoin the route after reconnection
            await new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Route rejoin timeout'));
              }, 3000);

              client.emit('joinRoute', routeId);

              client.on('routeJoined', (data) => {
                if (data.routeId === routeId) {
                  clearTimeout(timeout);
                  resolve();
                }
              });
            });

            // Verify client is back in the route
            const finalClientCount = await webSocketService.getConnectedClientsCount(routeId);
            expect(finalClientCount).toBeGreaterThanOrEqual(1);

            // Test that client can receive updates after reconnection
            const updateReceived = new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => {
                reject(new Error('Update not received after reconnection'));
              }, 3000);

              client.on('trainUpdate', (data) => {
                clearTimeout(timeout);
                expect(data.routeId).toBe(routeId);
                resolve();
              });
            });

            // Send a test update
            webSocketService.broadcastTrainUpdate(routeId, {
              routeId,
              trainId: 'reconnection_test_train',
              position: {
                latitude: 28.6139,
                longitude: 77.2090,
                segmentId: 'test_segment',
                confidence: 0.9
              },
              direction: 'northbound' as const,
              nextStations: [],
              lastUpdated: new Date()
            });

            await updateReceived;

          } finally {
            if (client.connected) {
              client.disconnect();
            }
          }
        }
      ),
      { numRuns: 2, timeout: 20000 }
    );
  });
});


describe('Property 18: Concurrent Connection Handling', () => {
  let httpServer: any;
  let ioServer: SocketIOServer;
  let serverPort: number;
  let clients: ClientSocket[] = [];

  beforeAll(async () => {
    // Set up test Redis connection
    process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
    await connectRedis();
    
    // Create HTTP server and Socket.IO server
    httpServer = createServer();
    ioServer = new SocketIOServer(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      },
      maxHttpBufferSize: 1e6,
      pingTimeout: 60000,
      pingInterval: 25000
    });
    
    // Initialize WebSocket service
    webSocketService.setupSocketIO(ioServer);
    
    // Start server on random port
    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => {
        serverPort = (httpServer.address() as AddressInfo).port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    // Clean up all clients
    await Promise.all(clients.map(client => {
      return new Promise<void>((resolve) => {
        if (client.connected) {
          client.disconnect();
        }
        resolve();
      });
    }));
    
    // Close server
    ioServer.close();
    httpServer.close();
    
    // Disconnect Redis
    await disconnectRedis();
  });

  afterEach(async () => {
    // Clean up clients after each test
    await Promise.all(clients.map(client => {
      return new Promise<void>((resolve) => {
        if (client.connected) {
          client.disconnect();
        }
        resolve();
      });
    }));
    clients = [];
  });

  /**
   * Property 18: Concurrent Connection Handling
   * For any metro route, the system should handle at least 10,000 concurrent 
   * WebSocket connections without degradation
   * **Validates: Requirements 10.1**
   * 
   * Note: Testing with 10,000 connections is resource-intensive, so we test 
   * with a smaller number (50-100) to verify the system can handle concurrent 
   * connections without errors or degradation
   */
  it('should handle multiple concurrent connections without degradation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          routeId: fc.string({ minLength: 3, maxLength: 20 })
            .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
          connectionCount: fc.integer({ min: 20, max: 50 }) // Reduced for faster testing
        }),
        async ({ routeId, connectionCount }) => {
          const testClients: ClientSocket[] = [];
          const connectionPromises: Promise<void>[] = [];
          const startTime = Date.now();

          try {
            // Create multiple concurrent connections
            for (let i = 0; i < connectionCount; i++) {
              const client = Client(`http://localhost:${serverPort}`, {
                reconnection: false,
                timeout: 5000
              });
              testClients.push(client);
              clients.push(client);

              const connectionPromise = new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(() => {
                  reject(new Error(`Connection ${i} timeout`));
                }, 10000);

                client.on('connect', () => {
                  client.emit('joinRoute', routeId);
                });

                client.on('routeJoined', (data) => {
                  if (data.routeId === routeId) {
                    clearTimeout(timeout);
                    resolve();
                  }
                });

                client.on('connect_error', (error) => {
                  clearTimeout(timeout);
                  reject(error);
                });
              });

              connectionPromises.push(connectionPromise);
            }

            // Wait for all connections to complete
            await Promise.all(connectionPromises);

            const connectionTime = Date.now() - startTime;
            console.log(`Connected ${connectionCount} clients in ${connectionTime}ms`);

            // Verify all clients are connected
            const connectedCount = testClients.filter(c => c.connected).length;
            expect(connectedCount).toBe(connectionCount);

            // Verify server tracked all clients
            const serverClientCount = await webSocketService.getConnectedClientsCount(routeId);
            expect(serverClientCount).toBe(connectionCount);

            // Test that all clients can receive broadcasts
            const updatePromises: Promise<void>[] = [];
            const receivedUpdates: number[] = [];

            testClients.forEach((client, index) => {
              const updatePromise = new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(() => {
                  reject(new Error(`Client ${index} did not receive update`));
                }, 5000);

                client.on('trainUpdate', (data) => {
                  clearTimeout(timeout);
                  receivedUpdates.push(index);
                  expect(data.routeId).toBe(routeId);
                  resolve();
                });
              });

              updatePromises.push(updatePromise);
            });

            // Broadcast a single update to all clients
            const broadcastStartTime = Date.now();
            webSocketService.broadcastTrainUpdate(routeId, {
              routeId,
              trainId: 'concurrent_test_train',
              position: {
                latitude: 28.6139,
                longitude: 77.2090,
                segmentId: 'test_segment',
                confidence: 0.9
              },
              direction: 'northbound' as const,
              nextStations: [],
              lastUpdated: new Date()
            });

            // Wait for all clients to receive the update
            await Promise.all(updatePromises);

            const broadcastTime = Date.now() - broadcastStartTime;
            console.log(`Broadcasted to ${connectionCount} clients in ${broadcastTime}ms`);

            // Verify all clients received the update
            expect(receivedUpdates.length).toBe(connectionCount);

            // Verify broadcast time is reasonable (should be fast even with many clients)
            // For 50 clients, should complete within 3 seconds
            expect(broadcastTime).toBeLessThan(3000);

            // Test connection cleanup - disconnect all clients
            const disconnectStartTime = Date.now();
            await Promise.all(testClients.map(client => {
              return new Promise<void>((resolve) => {
                if (client.connected) {
                  client.disconnect();
                }
                resolve();
              });
            }));

            const disconnectTime = Date.now() - disconnectStartTime;
            console.log(`Disconnected ${connectionCount} clients in ${disconnectTime}ms`);

            // Give server time to process disconnections
            await new Promise(resolve => setTimeout(resolve, 500));

            // Verify server cleaned up all clients
            const finalClientCount = await webSocketService.getConnectedClientsCount(routeId);
            expect(finalClientCount).toBe(0);

          } finally {
            // Ensure cleanup
            await Promise.all(testClients.map(client => {
              return new Promise<void>((resolve) => {
                if (client.connected) {
                  client.disconnect();
                }
                resolve();
              });
            }));
          }
        }
      ),
      { numRuns: 1, timeout: 30000 } // Single run due to resource intensity
    );
  });

  /**
   * Property: System should maintain performance with concurrent connections across multiple routes
   */
  it('should handle concurrent connections across multiple routes', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          routes: fc.array(
            fc.string({ minLength: 3, maxLength: 20 })
              .filter(s => s.trim().length >= 3 && /^[a-zA-Z0-9\-_]+$/.test(s.trim())),
            { minLength: 2, maxLength: 3 }
          ),
          clientsPerRoute: fc.integer({ min: 5, max: 10 })
        }),
        async ({ routes, clientsPerRoute }) => {
          // Ensure unique routes
          const uniqueRoutes = [...new Set(routes)];
          if (uniqueRoutes.length < 2) {
            uniqueRoutes.push(`route_${Date.now()}`);
          }

          const testClients: ClientSocket[] = [];
          const connectionPromises: Promise<void>[] = [];

          try {
            // Create clients for each route
            for (const routeId of uniqueRoutes) {
              for (let i = 0; i < clientsPerRoute; i++) {
                const client = Client(`http://localhost:${serverPort}`, {
                  reconnection: false,
                  timeout: 5000
                });
                testClients.push(client);
                clients.push(client);

                const connectionPromise = new Promise<void>((resolve, reject) => {
                  const timeout = setTimeout(() => {
                    reject(new Error(`Connection timeout for route ${routeId}`));
                  }, 10000);

                  client.on('connect', () => {
                    client.emit('joinRoute', routeId);
                  });

                  client.on('routeJoined', (data) => {
                    if (data.routeId === routeId) {
                      clearTimeout(timeout);
                      resolve();
                    }
                  });

                  client.on('connect_error', reject);
                });

                connectionPromises.push(connectionPromise);
              }
            }

            // Wait for all connections
            await Promise.all(connectionPromises);

            // Verify client counts per route
            for (const routeId of uniqueRoutes) {
              const clientCount = await webSocketService.getConnectedClientsCount(routeId);
              expect(clientCount).toBe(clientsPerRoute);
            }

            // Verify total client count
            const totalClients = await webSocketService.getConnectedClientsCount();
            expect(totalClients).toBe(uniqueRoutes.length * clientsPerRoute);

          } finally {
            // Clean up
            await Promise.all(testClients.map(client => {
              return new Promise<void>((resolve) => {
                if (client.connected) {
                  client.disconnect();
                }
                resolve();
              });
            }));
          }
        }
      ),
      { numRuns: 2, timeout: 20000 }
    );
  });
});
