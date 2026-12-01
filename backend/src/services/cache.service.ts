/**
 * In-Memory High-Throughput Cache, Concurrency Guard, and Rate Limiter
 * Designed for low-latency session validation and scaling attendance verification spikes.
 */

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface SystemMetrics {
  uptimeSeconds: number;
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  hitRatePercent: number;
  activeCachedSessions: number;
  activeLocks: number;
  memoryUsageMB: number;
}

export class SystemCacheService {
  private static cache = new Map<string, CacheEntry<any>>();
  private static locks = new Set<string>();
  private static rateLimitBuckets = new Map<string, { tokens: number; lastRefill: number }>();
  
  // Metrics tracking
  private static startTime = Date.now();
  private static totalRequests = 0;
  private static cacheHits = 0;
  private static cacheMisses = 0;

  /**
   * Sets a value in the in-memory cache with a TTL (Time To Live) in seconds.
   */
  public static set<T>(key: string, value: T, ttlSeconds: number = 60): void {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    this.cache.set(key, { value, expiresAt });
  }

  /**
   * Retrieves a value from the cache, returning null if expired or missing.
   */
  public static get<T>(key: string): T | null {
    this.totalRequests++;
    const entry = this.cache.get(key);

    if (!entry) {
      this.cacheMisses++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.cacheMisses++;
      return null;
    }

    this.cacheHits++;
    return entry.value as T;
  }

  /**
   * Deletes a specific key from cache.
   */
  public static invalidate(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Deletes all keys matching a prefix (e.g., 'session:', 'enrollment:').
   */
  public static invalidatePrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Concurrency Lock: Acquires an exclusive lock for an action key (e.g. `verify:${studentId}:${sessionId}`).
   * Returns true if lock was acquired, false if already locked by another concurrent worker.
   */
  public static acquireLock(key: string): boolean {
    if (this.locks.has(key)) {
      return false;
    }
    this.locks.add(key);
    return true;
  }

  /**
   * Releases an acquired concurrency lock.
   */
  public static releaseLock(key: string): void {
    this.locks.delete(key);
  }

  /**
   * Token Bucket Rate Limiter: Allows `capacity` actions every `intervalMs`.
   */
  public static checkRateLimit(
    identifier: string,
    capacity: number = 8,
    intervalMs: number = 5000
  ): { allowed: boolean; remaining: number } {
    const now = Date.now();
    let bucket = this.rateLimitBuckets.get(identifier);

    if (!bucket) {
      bucket = { tokens: capacity, lastRefill: now };
      this.rateLimitBuckets.set(identifier, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill;
    if (elapsed > intervalMs) {
      bucket.tokens = capacity;
      bucket.lastRefill = now;
    }

    if (bucket.tokens > 0) {
      bucket.tokens--;
      return { allowed: true, remaining: bucket.tokens };
    }

    return { allowed: false, remaining: 0 };
  }

  /**
   * Clean up expired entries every 60 seconds
   */
  public static cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
    // Purge old rate limit buckets (idle for > 15 minutes)
    for (const [key, bucket] of this.rateLimitBuckets.entries()) {
      if (now - bucket.lastRefill > 15 * 60 * 1000) {
        this.rateLimitBuckets.delete(key);
      }
    }
  }

  /**
   * Returns current system observability metrics.
   */
  public static getMetrics(): SystemMetrics {
    const total = this.cacheHits + this.cacheMisses;
    const hitRate = total > 0 ? (this.cacheHits / total) * 100 : 0;
    const mem = process.memoryUsage();

    let activeSessionsCount = 0;
    for (const key of this.cache.keys()) {
      if (key.startsWith('session:')) activeSessionsCount++;
    }

    return {
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
      totalRequests: this.totalRequests,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      hitRatePercent: Math.round(hitRate * 10) / 10,
      activeCachedSessions: activeSessionsCount,
      activeLocks: this.locks.size,
      memoryUsageMB: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
    };
  }
}

// Start periodic cleanup
setInterval(() => {
  SystemCacheService.cleanup();
}, 60000);
