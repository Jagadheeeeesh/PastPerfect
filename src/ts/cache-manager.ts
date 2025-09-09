import type { CacheEntry, ImageData, EnhancementSettings, EnhancementResult } from './types/index.js';
import { EventManager } from './core/event-manager.js';

/**
 * Cache Manager using IndexedDB for persistent storage
 */
export class CacheManager {
  private static instance: CacheManager;
  private db: IDBDatabase | null = null;
  private readonly dbName = 'PhotoEnhancerCache';
  private readonly dbVersion = 1;
  private readonly storeName = 'enhancements';
  private readonly maxCacheSize = 100; // Maximum number of cached items
  private eventManager = EventManager.getInstance();

  private constructor() {}

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  /**
   * Initialize the cache database
   */
  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => {
        reject(new Error('Failed to open cache database'));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('expiresAt', 'expiresAt', { unique: false });
        }
      };
    });
  }

  /**
   * Generate cache key from image data and settings
   */
  private generateCacheKey(imageData: ImageData, settings: EnhancementSettings): string {
    const imageHash = this.hashString(imageData.originalBase64);
    const settingsHash = this.hashString(JSON.stringify(settings));
    return `${imageHash}_${settingsHash}`;
  }

  /**
   * Simple hash function for generating cache keys
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < Math.min(str.length, 1000); i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Check if enhancement is cached
   */
  async isCached(imageData: ImageData, settings: EnhancementSettings): Promise<boolean> {
    if (!this.db) return false;

    const cacheKey = this.generateCacheKey(imageData, settings);
    
    return new Promise((resolve) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(cacheKey);

      request.onsuccess = () => {
        const entry: CacheEntry | undefined = request.result;
        const isValid = entry && entry.expiresAt > Date.now();
        resolve(!!isValid);
      };

      request.onerror = () => resolve(false);
    });
  }

  /**
   * Get cached enhancement result
   */
  async getCached(imageData: ImageData, settings: EnhancementSettings): Promise<EnhancementResult | null> {
    if (!this.db) return null;

    const cacheKey = this.generateCacheKey(imageData, settings);
    
    return new Promise((resolve) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(cacheKey);

      request.onsuccess = () => {
        const entry: CacheEntry | undefined = request.result;
        
        if (entry && entry.expiresAt > Date.now()) {
          resolve(entry.result);
        } else {
          // Remove expired entry
          if (entry) {
            this.removeCached(cacheKey);
          }
          resolve(null);
        }
      };

      request.onerror = () => resolve(null);
    });
  }

  /**
   * Cache enhancement result
   */
  async setCached(
    imageData: ImageData,
    settings: EnhancementSettings,
    result: EnhancementResult,
    ttlHours: number = 24
  ): Promise<void> {
    if (!this.db) return;

    const cacheKey = this.generateCacheKey(imageData, settings);
    const expiresAt = Date.now() + (ttlHours * 60 * 60 * 1000);

    const entry: CacheEntry = {
      id: cacheKey,
      imageData,
      settings,
      result,
      expiresAt
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.put(entry);

      request.onsuccess = () => {
        this.eventManager.emit('cache-updated', { entry });
        this.cleanupOldEntries();
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to cache enhancement result'));
      };
    });
  }

  /**
   * Remove specific cached entry
   */
  private async removeCached(cacheKey: string): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.delete(cacheKey);

      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    });
  }

  /**
   * Clean up old cache entries to maintain size limit
   */
  private async cleanupOldEntries(): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const index = store.index('timestamp');
      const request = index.openCursor();

      const entries: CacheEntry[] = [];

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        
        if (cursor) {
          entries.push(cursor.value);
          cursor.continue();
        } else {
          // Remove expired entries first
          const now = Date.now();
          const expiredEntries = entries.filter(entry => entry.expiresAt <= now);
          
          // If still over limit, remove oldest entries
          const validEntries = entries.filter(entry => entry.expiresAt > now);
          if (validEntries.length > this.maxCacheSize) {
            validEntries.sort((a, b) => a.expiresAt - b.expiresAt);
            const entriesToRemove = validEntries.slice(0, validEntries.length - this.maxCacheSize);
            expiredEntries.push(...entriesToRemove);
          }

          // Remove entries
          expiredEntries.forEach(entry => {
            store.delete(entry.id);
          });

          resolve();
        }
      };

      request.onerror = () => resolve();
    });
  }

  /**
   * Clear all cached data
   */
  async clearCache(): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to clear cache'));
    });
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{ count: number; size: number }> {
    if (!this.db) return { count: 0, size: 0 };

    return new Promise((resolve) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        const entries: CacheEntry[] = request.result;
        const validEntries = entries.filter(entry => entry.expiresAt > Date.now());
        
        const size = validEntries.reduce((total, entry) => {
          return total + (entry.result.enhancedImageData?.length || 0);
        }, 0);

        resolve({
          count: validEntries.length,
          size: Math.round(size / 1024) // Size in KB
        });
      };

      request.onerror = () => resolve({ count: 0, size: 0 });
    });
  }
}