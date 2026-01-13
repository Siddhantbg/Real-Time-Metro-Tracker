import { getRedisClient } from '../config/redis';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string; // Key prefix
}

export class CacheManager {
  private redis?: ReturnType<typeof getRedisClient>;
  private defaultTTL = 300; // 5 minutes default
  private defaultPrefix = 'metro-tracker';

  constructor() {
    try {
      this.redis = getRedisClient();
    } catch (error) {
      // Redis not available, will operate in no-cache mode
      this.redis = undefined;
    }
  }

  /**
   * Generate a cache key with optional prefix
   */
  private generateKey(key: string, prefix?: string): string {
    const keyPrefix = prefix || this.defaultPrefix;
    return `${keyPrefix}:${key}`;
  }

  /**
   * Get cached data
   */
  async get<T>(key: string, options: CacheOptions = {}): Promise<T | null> {
    try {
      if (!this.redis) return null; // No cache available
      
      const cacheKey = this.generateKey(key, options.prefix);
      const cached = await this.redis.get(cacheKey);
      
      if (cached) {
        return JSON.parse(cached) as T;
      }
      
      return null;
    } catch (error) {
      console.error('Cache get error:', error);
      return null; // Fail gracefully
    }
  }

  /**
   * Set cached data
   */
  async set(key: string, data: any, options: CacheOptions = {}): Promise<void> {
    try {
      if (!this.redis) return; // No cache available
      
      const cacheKey = this.generateKey(key, options.prefix);
      const ttl = options.ttl || this.defaultTTL;
      
      await this.redis.setEx(cacheKey, ttl, JSON.stringify(data));
    } catch (error) {
      console.error('Cache set error:', error);
      // Fail gracefully - don't throw error
    }
  }

  /**
   * Delete cached data
   */
  async delete(key: string, options: CacheOptions = {}): Promise<void> {
    try {
      if (!this.redis) return; // No cache available
      
      const cacheKey = this.generateKey(key, options.prefix);
      await this.redis.del(cacheKey);
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async deletePattern(pattern: string, options: CacheOptions = {}): Promise<void> {
    try {
      if (!this.redis) return; // No cache available
      
      const keyPattern = this.generateKey(pattern, options.prefix);
      const keys = await this.redis.keys(keyPattern);
      
      if (keys.length > 0) {
        await this.redis.del(keys);
      }
    } catch (error) {
      console.error('Cache delete pattern error:', error);
    }
  }

  /**
   * Get or set cached data (cache-aside pattern)
   */
  async getOrSet<T>(
    key: string, 
    fetchFunction: () => Promise<T>, 
    options: CacheOptions = {}
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.get<T>(key, options);
    if (cached !== null) {
      return cached;
    }

    // If not in cache, fetch the data
    const data = await fetchFunction();
    
    // Store in cache for next time
    await this.set(key, data, options);
    
    return data;
  }

  /**
   * Check if Redis is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      if (!this.redis) return false;
      await this.redis.ping();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{ connected: boolean; keyCount?: number }> {
    try {
      const connected = await this.isAvailable();
      if (!connected) {
        return { connected: false };
      }

      const keyCount = await this.redis!.dbSize();
      return { connected: true, keyCount };
    } catch (error) {
      return { connected: false };
    }
  }
}

// Export singleton instance
export const cacheManager = new CacheManager();