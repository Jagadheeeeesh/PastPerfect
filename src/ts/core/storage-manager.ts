import type { UserPreferences, HistoryEntry, ImageData, EnhancementSettings } from '../types/index.js';
import { EventManager } from './event-manager.js';

/**
 * Storage Manager for user preferences and enhancement history
 */
export class StorageManager {
  private static instance: StorageManager;
  private readonly eventManager = EventManager.getInstance();
  private readonly preferencesKey = 'photoenhancer_preferences';
  private readonly historyKey = 'photoenhancer_history';
  private readonly maxHistoryItems = 50;

  private constructor() {}

  static getInstance(): StorageManager {
    if (!StorageManager.instance) {
      StorageManager.instance = new StorageManager();
    }
    return StorageManager.instance;
  }

  /**
   * Get default preferences
   */
  private getDefaultPreferences(): UserPreferences {
    return {
      defaultSettings: {
        intensity: 'moderate',
        colorize: true,
        noiseReduction: true,
        sharpening: true
      },
      theme: 'auto',
      autoSave: true,
      maxCacheSize: 100,
      compressionQuality: 0.9
    };
  }

  /**
   * Load user preferences
   */
  async loadPreferences(): Promise<UserPreferences> {
    try {
      const stored = localStorage.getItem(this.preferencesKey);
      if (stored) {
        const preferences = JSON.parse(stored) as UserPreferences;
        // Merge with defaults to handle new settings
        return { ...this.getDefaultPreferences(), ...preferences };
      }
    } catch (error) {
      console.warn('Failed to load preferences:', error);
    }
    
    return this.getDefaultPreferences();
  }

  /**
   * Save user preferences
   */
  async savePreferences(preferences: UserPreferences): Promise<void> {
    try {
      localStorage.setItem(this.preferencesKey, JSON.stringify(preferences));
      this.eventManager.emit('preferences-updated', { preferences });
    } catch (error) {
      console.error('Failed to save preferences:', error);
      throw new Error('Failed to save preferences');
    }
  }

  /**
   * Update specific preference
   */
  async updatePreference<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ): Promise<void> {
    const preferences = await this.loadPreferences();
    preferences[key] = value;
    await this.savePreferences(preferences);
  }

  /**
   * Load enhancement history
   */
  async loadHistory(): Promise<HistoryEntry[]> {
    try {
      const stored = localStorage.getItem(this.historyKey);
      if (stored) {
        const history = JSON.parse(stored) as HistoryEntry[];
        return history.sort((a, b) => b.timestamp - a.timestamp);
      }
    } catch (error) {
      console.warn('Failed to load history:', error);
    }
    
    return [];
  }

  /**
   * Add entry to enhancement history
   */
  async addToHistory(entry: HistoryEntry): Promise<void> {
    try {
      const history = await this.loadHistory();
      
      // Remove duplicate if exists
      const existingIndex = history.findIndex(h => h.id === entry.id);
      if (existingIndex !== -1) {
        history.splice(existingIndex, 1);
      }
      
      // Add new entry at the beginning
      history.unshift(entry);
      
      // Limit history size
      if (history.length > this.maxHistoryItems) {
        history.splice(this.maxHistoryItems);
      }
      
      localStorage.setItem(this.historyKey, JSON.stringify(history));
      this.eventManager.emit('history-updated', { entry });
    } catch (error) {
      console.error('Failed to add to history:', error);
      throw new Error('Failed to save to history');
    }
  }

  /**
   * Remove entry from history
   */
  async removeFromHistory(id: string): Promise<void> {
    try {
      const history = await this.loadHistory();
      const filteredHistory = history.filter(entry => entry.id !== id);
      localStorage.setItem(this.historyKey, JSON.stringify(filteredHistory));
    } catch (error) {
      console.error('Failed to remove from history:', error);
      throw new Error('Failed to remove from history');
    }
  }

  /**
   * Clear all history
   */
  async clearHistory(): Promise<void> {
    try {
      localStorage.removeItem(this.historyKey);
    } catch (error) {
      console.error('Failed to clear history:', error);
      throw new Error('Failed to clear history');
    }
  }

  /**
   * Get history statistics
   */
  async getHistoryStats(): Promise<{ 
    totalEnhancements: number; 
    averageProcessingTime: number;
    averageQualityScore: number;
    mostUsedSettings: EnhancementSettings;
  }> {
    const history = await this.loadHistory();
    
    if (history.length === 0) {
      return {
        totalEnhancements: 0,
        averageProcessingTime: 0,
        averageQualityScore: 0,
        mostUsedSettings: this.getDefaultPreferences().defaultSettings
      };
    }

    const totalProcessingTime = history.reduce((sum, entry) => sum + entry.processingTime, 0);
    const totalQualityScore = history.reduce((sum, entry) => sum + entry.qualityScore, 0);
    
    // Find most used settings
    const settingsCount = new Map<string, { settings: EnhancementSettings; count: number }>();
    
    history.forEach(entry => {
      const key = JSON.stringify(entry.settings);
      if (settingsCount.has(key)) {
        settingsCount.get(key)!.count++;
      } else {
        settingsCount.set(key, { settings: entry.settings, count: 1 });
      }
    });

    let mostUsedSettings = this.getDefaultPreferences().defaultSettings;
    let maxCount = 0;
    
    settingsCount.forEach(({ settings, count }) => {
      if (count > maxCount) {
        maxCount = count;
        mostUsedSettings = settings;
      }
    });

    return {
      totalEnhancements: history.length,
      averageProcessingTime: totalProcessingTime / history.length,
      averageQualityScore: totalQualityScore / history.length,
      mostUsedSettings
    };
  }

  /**
   * Export user data
   */
  async exportData(): Promise<{ 
    preferences: UserPreferences; 
    history: HistoryEntry[];
    exportDate: string;
  }> {
    const preferences = await this.loadPreferences();
    const history = await this.loadHistory();
    
    return {
      preferences,
      history: history.map(entry => ({
        ...entry,
        // Remove large image data for export
        originalImage: { ...entry.originalImage, originalBase64: '' },
        enhancedImage: { ...entry.enhancedImage, enhancedBase64: '' }
      })),
      exportDate: new Date().toISOString()
    };
  }

  /**
   * Import user data
   */
  async importData(data: { 
    preferences?: UserPreferences; 
    history?: HistoryEntry[];
  }): Promise<void> {
    try {
      if (data.preferences) {
        await this.savePreferences(data.preferences);
      }
      
      if (data.history) {
        localStorage.setItem(this.historyKey, JSON.stringify(data.history));
      }
    } catch (error) {
      console.error('Failed to import data:', error);
      throw new Error('Failed to import data');
    }
  }
}
