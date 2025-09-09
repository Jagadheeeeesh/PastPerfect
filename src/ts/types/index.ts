// Core application types
export interface ImageData {
  id: string;
  originalBase64: string;
  enhancedBase64?: string;
  mimeType: string;
  fileName: string;
  fileSize: number;
  width?: number;
  height?: number;
  timestamp: number;
}

export interface EnhancementSettings {
  intensity: 'light' | 'moderate' | 'strong';
  colorize: boolean;
  noiseReduction: boolean;
  sharpening: boolean;
}

export interface EnhancementResult {
  success: boolean;
  enhancedImageData?: string;
  processingTime: number;
  qualityScore: number;
  error?: string;
  modelUsed?: string;
}

export interface CacheEntry {
  id: string;
  imageData: ImageData;
  settings: EnhancementSettings;
  result: EnhancementResult;
  expiresAt: number;
}

export interface UserPreferences {
  defaultSettings: EnhancementSettings;
  theme: 'light' | 'dark' | 'auto';
  autoSave: boolean;
  maxCacheSize: number;
  compressionQuality: number;
}

export interface ProgressStep {
  progress: number;
  text: string;
  timestamp: number;
}

export interface HistoryEntry {
  id: string;
  originalImage: ImageData;
  enhancedImage: ImageData;
  settings: EnhancementSettings;
  timestamp: number;
  processingTime: number;
  qualityScore: number;
}

export interface TouchGesture {
  type: 'pinch' | 'pan' | 'tap' | 'double-tap';
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  scale: number;
  deltaX: number;
  deltaY: number;
}

export interface AIModel {
  id: string;
  name: string;
  endpoint: string;
  priority: number;
  isAvailable: boolean;
  lastUsed?: number;
}

// Event types
export interface AppEvents {
  'image-uploaded': { imageData: ImageData };
  'enhancement-started': { imageId: string; settings: EnhancementSettings };
  'enhancement-progress': { imageId: string; progress: ProgressStep };
  'enhancement-completed': { imageId: string; result: EnhancementResult };
  'enhancement-failed': { imageId: string; error: string };
  'cache-updated': { entry: CacheEntry };
  'preferences-updated': { preferences: UserPreferences };
  'history-updated': { entry: HistoryEntry };
}
