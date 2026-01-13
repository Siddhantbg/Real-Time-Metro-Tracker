import { createClient, RedisClientType } from 'redis';

let redisClient: RedisClientType;
let redisSubscriber: RedisClientType;
let redisPublisher: RedisClientType;

export async function connectRedis(): Promise<void> {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  
  try {
    // Main Redis client
    redisClient = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: 5000,
      },
    });
    
    // Subscriber client for pub/sub
    redisSubscriber = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: 5000,
      },
    });
    
    // Publisher client for pub/sub
    redisPublisher = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: 5000,
      },
    });
    
    // Error handlers
    redisClient.on('error', (error) => {
      console.error('Redis client error:', error);
    });
    
    redisSubscriber.on('error', (error) => {
      console.error('Redis subscriber error:', error);
    });
    
    redisPublisher.on('error', (error) => {
      console.error('Redis publisher error:', error);
    });
    
    // Connect all clients
    await Promise.all([
      redisClient.connect(),
      redisSubscriber.connect(),
      redisPublisher.connect()
    ]);
    
    console.log('Connected to Redis');
    
  } catch (error) {
    console.error('Failed to connect to Redis:', error);
    throw error;
  }
}

export async function disconnectRedis(): Promise<void> {
  try {
    await Promise.all([
      redisClient?.quit(),
      redisSubscriber?.quit(),
      redisPublisher?.quit()
    ]);
    console.log('Disconnected from Redis');
  } catch (error) {
    console.error('Error disconnecting from Redis:', error);
    throw error;
  }
}

export function getRedisClient(): RedisClientType {
  if (!redisClient) {
    throw new Error('Redis client not initialized. Call connectRedis() first.');
  }
  return redisClient;
}

export function getRedisSubscriber(): RedisClientType {
  if (!redisSubscriber) {
    throw new Error('Redis subscriber not initialized. Call connectRedis() first.');
  }
  return redisSubscriber;
}

export function getRedisPublisher(): RedisClientType {
  if (!redisPublisher) {
    throw new Error('Redis publisher not initialized. Call connectRedis() first.');
  }
  return redisPublisher;
}