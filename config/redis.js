import { createClient } from 'redis';
import dotenv from 'dotenv';

dotenv.config();

// Create Redis client
const redisClient = createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        console.error('❌ Redis: Too many reconnection attempts');
        return new Error('Too many retries');
      }
      // Reconnect after
      return retries * 100;
    },
  },
  password: process.env.REDIS_PASSWORD && process.env.REDIS_PASSWORD.length > 0 ? process.env.REDIS_PASSWORD : undefined,
  database: parseInt(process.env.REDIS_DB || '0'),
});

// Error handling
redisClient.on('error', (err) => {
  console.error('❌ Redis Client Error:', err);
});

redisClient.on('connect', () => {
  console.log('🔄 Redis: Connecting...');
});

redisClient.on('ready', () => {
  console.log('✅ Redis: Connected and ready');
});

redisClient.on('reconnecting', () => {
  console.log('🔄 Redis: Reconnecting...');
});

redisClient.on('end', () => {
  console.log('🔌 Redis: Connection closed');
});

// Connect to Redis
(async () => {
  try {
    await redisClient.connect();
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error);
    // Don't exit process - app can work without Redis (degraded mode)
  }
})();

/**
 * Session cache operations
 */
export const SessionCache = {
  // Get session from Redis
  async get(sessionId) {
    try {
      const data = await redisClient.get(`session:${sessionId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis SessionCache.get error:', error);
      return null;
    }
  },

  // Set session in Redis with TTL
  async set(sessionId, sessionData, ttl = 86400) {
    try {
      await redisClient.setEx(
        `session:${sessionId}`,
        ttl, // 24 hours default
        JSON.stringify(sessionData)
      );
      return true;
    } catch (error) {
      console.error('Redis SessionCache.set error:', error);
      return false;
    }
  },

  // Update session last activity
  async updateActivity(sessionId, ttl = 86400) {
    try {
      await redisClient.expire(`session:${sessionId}`, ttl);
      return true;
    } catch (error) {
      console.error('Redis SessionCache.updateActivity error:', error);
      return false;
    }
  },

  // Delete session
  async delete(sessionId) {
    try {
      await redisClient.del(`session:${sessionId}`);
      return true;
    } catch (error) {
      console.error('Redis SessionCache.delete error:', error);
      return false;
    }
  },

  // Get session by device fingerprint
  async getByFingerprint(fingerprint) {
    try {
      const sessionId = await redisClient.get(`fingerprint:${fingerprint}`);
      if (!sessionId) return null;
      return await this.get(sessionId);
    } catch (error) {
      console.error('Redis SessionCache.getByFingerprint error:', error);
      return null;
    }
  },

  // Link fingerprint to session
  async linkFingerprint(fingerprint, sessionId, ttl = 604800) {
    try {
      // 7 days for fingerprint mapping
      await redisClient.setEx(`fingerprint:${fingerprint}`, ttl, sessionId);
      return true;
    } catch (error) {
      console.error('Redis SessionCache.linkFingerprint error:', error);
      return false;
    }
  },

  // Get session by IP address (for recovery)
  async getByIP(ipAddress) {
    try {
      const sessionId = await redisClient.get(`ip:${ipAddress}`);
      if (!sessionId) return null;
      return await this.get(sessionId);
    } catch (error) {
      console.error('Redis SessionCache.getByIP error:', error);
      return null;
    }
  },

  // Link IP to session (for recovery when localStorage is cleared)
  async linkIP(ipAddress, sessionId, ttl = 604800) {
    try {
      // 7 days for IP mapping
      await redisClient.setEx(`ip:${ipAddress}`, ttl, sessionId);
      return true;
    } catch (error) {
      console.error('Redis SessionCache.linkIP error:', error);
      return false;
    }
  },

  // Link IP + fingerprint combination (strongest match)
  async linkIPAndFingerprint(ipAddress, fingerprint, sessionId, ttl = 604800) {
    try {
      const key = `ipfp:${ipAddress}:${fingerprint}`;
      await redisClient.setEx(key, ttl, sessionId);
      return true;
    } catch (error) {
      console.error('Redis SessionCache.linkIPAndFingerprint error:', error);
      return false;
    }
  },

  // Get session by IP + fingerprint combination
  async getByIPAndFingerprint(ipAddress, fingerprint) {
    try {
      const key = `ipfp:${ipAddress}:${fingerprint}`;
      const sessionId = await redisClient.get(key);
      if (!sessionId) return null;
      return await this.get(sessionId);
    } catch (error) {
      console.error('Redis SessionCache.getByIPAndFingerprint error:', error);
      return null;
    }
  },

  // Store cart in session
  async setCart(sessionId, cartData, ttl = 86400) {
    try {
      await redisClient.setEx(
        `cart:${sessionId}`,
        ttl,
        JSON.stringify(cartData)
      );
      return true;
    } catch (error) {
      console.error('Redis SessionCache.setCart error:', error);
      return false;
    }
  },

  // Get cart from session
  async getCart(sessionId) {
    try {
      const data = await redisClient.get(`cart:${sessionId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis SessionCache.getCart error:', error);
      return null;
    }
  },

  // Invalidate all session caches (pattern-based deletion)
  async invalidateAll() {
    try {
      // Get all session-related keys
      const sessionKeys = await redisClient.keys('session:*');
      const fingerprintKeys = await redisClient.keys('fingerprint:*');
      const cartKeys = await redisClient.keys('cart:*');
      
      const allKeys = [...sessionKeys, ...fingerprintKeys, ...cartKeys];
      if (allKeys.length > 0) {
        await redisClient.del(allKeys);
      }
      return true;
    } catch (error) {
      console.error('Redis SessionCache.invalidateAll error:', error);
      return false;
    }
  },
};

/**
 * Product cache operations
 */
export const ProductCache = {
  // Get all products
  async getAll() {
    try {
      const data = await redisClient.get('products:all');
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis ProductCache.getAll error:', error);
      return null;
    }
  },

  // Set all products
  async setAll(products, ttl = 300) {
    try {
      // Cache for 5 minutes
      await redisClient.setEx('products:all', ttl, JSON.stringify(products));
      return true;
    } catch (error) {
      console.error('Redis ProductCache.setAll error:', error);
      return false;
    }
  },

  // Get single product
  async get(productId) {
    try {
      const data = await redisClient.get(`product:${productId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis ProductCache.get error:', error);
      return null;
    }
  },

  // Set single product
  async set(productId, productData, ttl = 600) {
    try {
      // Cache for 10 minutes
      await redisClient.setEx(
        `product:${productId}`,
        ttl,
        JSON.stringify(productData)
      );
      return true;
    } catch (error) {
      console.error('Redis ProductCache.set error:', error);
      return false;
    }
  },

  // Invalidate all products cache
  async invalidateAll() {
    try {
      await redisClient.del('products:all');
      return true;
    } catch (error) {
      console.error('Redis ProductCache.invalidateAll error:', error);
      return false;
    }
  },

  // Invalidate single product
  async invalidate(productId) {
    try {
      await redisClient.del(`product:${productId}`);
      await this.invalidateAll(); // Also invalidate the list
      return true;
    } catch (error) {
      console.error('Redis ProductCache.invalidate error:', error);
      return false;
    }
  },
};

/**
 * Order cache operations
 */
export const OrderCache = {
  // Get order by ID
  async get(orderId) {
    try {
      const data = await redisClient.get(`order:${orderId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis OrderCache.get error:', error);
      return null;
    }
  },

  // Set order
  async set(orderId, orderData, ttl = 3600) {
    try {
      // Cache for 1 hour
      await redisClient.setEx(`order:${orderId}`, ttl, JSON.stringify(orderData));
      return true;
    } catch (error) {
      console.error('Redis OrderCache.set error:', error);
      return false;
    }
  },

  // Get order by number
  async getByNumber(orderNumber) {
    try {
      const data = await redisClient.get(`order:number:${orderNumber}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis OrderCache.getByNumber error:', error);
      return null;
    }
  },

  // Set order by number
  async setByNumber(orderNumber, orderData, ttl = 3600) {
    try {
      await redisClient.setEx(
        `order:number:${orderNumber}`,
        ttl,
        JSON.stringify(orderData)
      );
      return true;
    } catch (error) {
      console.error('Redis OrderCache.setByNumber error:', error);
      return false;
    }
  },

  // Invalidate order cache
  async invalidate(orderId, orderNumber) {
    try {
      const promises = [redisClient.del(`order:${orderId}`)];
      if (orderNumber) {
        promises.push(redisClient.del(`order:number:${orderNumber}`));
      }
      await Promise.all(promises);
      return true;
    } catch (error) {
      console.error('Redis OrderCache.invalidate error:', error);
      return false;
    }
  },

  // Invalidate all order caches (pattern-based deletion)
  async invalidateAll() {
    try {
      // Get all order-related keys
      const keys = await redisClient.keys('order:*');
      const customerOrderKeys = await redisClient.keys('customer:orders:*');
      
      const allKeys = [...keys, ...customerOrderKeys];
      if (allKeys.length > 0) {
        await redisClient.del(allKeys);
      }
      return true;
    } catch (error) {
      console.error('Redis OrderCache.invalidateAll error:', error);
      return false;
    }
  },

  // Get customer orders
  async getCustomerOrders(email) {
    try {
      const data = await redisClient.get(`customer:orders:${email}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis OrderCache.getCustomerOrders error:', error);
      return null;
    }
  },

  // Set customer orders
  async setCustomerOrders(email, orders, ttl = 1800) {
    try {
      // Cache for 30 minutes
      await redisClient.setEx(
        `customer:orders:${email}`,
        ttl,
        JSON.stringify(orders)
      );
      return true;
    } catch (error) {
      console.error('Redis OrderCache.setCustomerOrders error:', error);
      return false;
    }
  },
};

/**
 * Rate limiting operations
 */
export const RateLimitCache = {
  // Check and increment rate limit
  async increment(key, windowSeconds = 60) {
    try {
      const current = await redisClient.incr(`ratelimit:${key}`);
      if (current === 1) {
        // First request, set expiry
        await redisClient.expire(`ratelimit:${key}`, windowSeconds);
      }
      return current;
    } catch (error) {
      console.error('Redis RateLimitCache.increment error:', error);
      return null;
    }
  },

  // Get current count
  async get(key) {
    try {
      const count = await redisClient.get(`ratelimit:${key}`);
      return count ? parseInt(count) : 0;
    } catch (error) {
      console.error('Redis RateLimitCache.get error:', error);
      return 0;
    }
  },

  // Reset rate limit
  async reset(key) {
    try {
      await redisClient.del(`ratelimit:${key}`);
      return true;
    } catch (error) {
      console.error('Redis RateLimitCache.reset error:', error);
      return false;
    }
  },
};

/**
 * Analytics operations
 */
export const AnalyticsCache = {
  // Increment counter
  async increment(key, amount = 1) {
    try {
      return await redisClient.incrBy(`analytics:${key}`, amount);
    } catch (error) {
      console.error('Redis AnalyticsCache.increment error:', error);
      return null;
    }
  },

  // Get counter value
  async get(key) {
    try {
      const value = await redisClient.get(`analytics:${key}`);
      return value ? parseInt(value) : 0;
    } catch (error) {
      console.error('Redis AnalyticsCache.get error:', error);
      return 0;
    }
  },

  // Track page view
  async trackPageView(path, sessionId) {
    try {
      const today = new Date().toISOString().split('T')[0];
      const promises = [
        redisClient.incr(`analytics:pageviews:${today}`),
        redisClient.incr(`analytics:pageviews:${path}:${today}`),
        redisClient.pfAdd(`analytics:unique_sessions:${today}`, sessionId),
      ];
      await Promise.all(promises);
      return true;
    } catch (error) {
      console.error('Redis AnalyticsCache.trackPageView error:', error);
      return false;
    }
  },

  // Track product view
  async trackProductView(productId, sessionId) {
    try {
      const today = new Date().toISOString().split('T')[0];
      await Promise.all([
        redisClient.incr(`analytics:product:${productId}:views:${today}`),
        redisClient.pfAdd(`analytics:product:${productId}:unique:${today}`, sessionId),
      ]);
      return true;
    } catch (error) {
      console.error('Redis AnalyticsCache.trackProductView error:', error);
      return false;
    }
  },

  // Get unique visitors count
  async getUniqueVisitors(date) {
    try {
      return await redisClient.pfCount(`analytics:unique_sessions:${date}`);
    } catch (error) {
      console.error('Redis AnalyticsCache.getUniqueVisitors error:', error);
      return 0;
    }
  },
};

/**
 * Geolocation cache
 */
export const GeoCache = {
  // Get cached location
  async get(ip) {
    try {
      const data = await redisClient.get(`geo:${ip}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis GeoCache.get error:', error);
      return null;
    }
  },

  // Set cached location
  async set(ip, locationData, ttl = 604800) {
    try {
      // Cache for 7 days
      await redisClient.setEx(`geo:${ip}`, ttl, JSON.stringify(locationData));
      return true;
    } catch (error) {
      console.error('Redis GeoCache.set error:', error);
      return false;
    }
  },
};

// Graceful shutdown
process.on('SIGINT', async () => {
  try {
    await redisClient.quit();
    console.log('Redis connection closed');
  } catch (error) {
    console.error('Error closing Redis connection:', error);
  }
});

export default redisClient;
export { redisClient };

