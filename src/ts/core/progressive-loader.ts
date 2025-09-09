/**
 * Progressive Loading Manager for enhanced images
 */
export class ProgressiveLoader {
  private static instance: ProgressiveLoader;
  private loadingQueue: Map<string, LoadTask> = new Map();
  private activeLoads = 0;
  private maxConcurrentLoads = 3;

  private constructor() {}

  static getInstance(): ProgressiveLoader {
    if (!ProgressiveLoader.instance) {
      ProgressiveLoader.instance = new ProgressiveLoader();
    }
    return ProgressiveLoader.instance;
  }

  /**
   * Load image progressively with quality levels
   */
  async loadProgressive(
    imageData: string,
    targetElement: HTMLImageElement,
    options: ProgressiveLoadOptions = {}
  ): Promise<void> {
    const {
      enablePreview = true,
      previewQuality = 0.1,
      intermediateQuality = 0.5,
      finalQuality = 1.0,
      onProgress
    } = options;

    const taskId = this.generateTaskId();
    const task: LoadTask = {
      id: taskId,
      imageData,
      targetElement,
      options,
      status: 'queued',
      progress: 0
    };

    this.loadingQueue.set(taskId, task);
    
    try {
      await this.processLoadTask(task);
    } catch (error) {
      console.error('Progressive loading failed:', error);
      throw error;
    } finally {
      this.loadingQueue.delete(taskId);
    }
  }

  private async processLoadTask(task: LoadTask): Promise<void> {
    // Wait for available slot
    while (this.activeLoads >= this.maxConcurrentLoads) {
      await this.sleep(100);
    }

    this.activeLoads++;
    task.status = 'loading';

    try {
      const { enablePreview, previewQuality, intermediateQuality, finalQuality, onProgress } = task.options;

      // Step 1: Load low-quality preview (if enabled)
      if (enablePreview && previewQuality) {
        task.progress = 10;
        onProgress?.(task.progress);
        
        const previewImage = await this.createResizedImage(task.imageData, previewQuality);
        task.targetElement.src = previewImage;
        task.targetElement.style.filter = 'blur(2px)';
        
        await this.sleep(50); // Small delay for visual feedback
      }

      // Step 2: Load intermediate quality
      if (intermediateQuality && intermediateQuality < finalQuality) {
        task.progress = 50;
        onProgress?.(task.progress);
        
        const intermediateImage = await this.createResizedImage(task.imageData, intermediateQuality);
        task.targetElement.src = intermediateImage;
        task.targetElement.style.filter = 'blur(1px)';
        
        await this.sleep(50);
      }

      // Step 3: Load final quality
      task.progress = 90;
      onProgress?.(task.progress);
      
      const finalImage = await this.createResizedImage(task.imageData, finalQuality);
      task.targetElement.src = finalImage;
      task.targetElement.style.filter = 'none';
      task.targetElement.style.transition = 'filter 0.3s ease';

      task.progress = 100;
      task.status = 'completed';
      onProgress?.(task.progress);

    } catch (error) {
      task.status = 'failed';
      throw error;
    } finally {
      this.activeLoads--;
    }
  }

  private async createResizedImage(imageData: string, quality: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          if (!ctx) {
            reject(new Error('Failed to get canvas context'));
            return;
          }

          // Calculate new dimensions based on quality
          const scale = Math.sqrt(quality); // Use square root for more gradual scaling
          canvas.width = Math.max(1, Math.floor(img.width * scale));
          canvas.height = Math.max(1, Math.floor(img.height * scale));

          // Configure canvas for better quality
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // Draw resized image
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Convert to data URL with appropriate quality
          const outputQuality = Math.max(0.1, Math.min(1.0, quality));
          const result = canvas.toDataURL('image/jpeg', outputQuality);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };
      
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = imageData;
    });
  }

  /**
   * Create optimized thumbnail
   */
  async createThumbnail(
    imageData: string,
    maxWidth: number = 200,
    maxHeight: number = 200,
    quality: number = 0.8
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          if (!ctx) {
            reject(new Error('Failed to get canvas context'));
            return;
          }

          // Calculate aspect ratio preserving dimensions
          const aspectRatio = img.width / img.height;
          let newWidth = maxWidth;
          let newHeight = maxHeight;

          if (aspectRatio > 1) {
            newHeight = maxWidth / aspectRatio;
          } else {
            newWidth = maxHeight * aspectRatio;
          }

          canvas.width = Math.floor(newWidth);
          canvas.height = Math.floor(newHeight);

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const result = canvas.toDataURL('image/jpeg', quality);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };
      
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = imageData;
    });
  }

  /**
   * Preload multiple images
   */
  async preloadImages(imageSources: string[]): Promise<HTMLImageElement[]> {
    const loadPromises = imageSources.map(src => this.preloadSingleImage(src));
    return Promise.all(loadPromises);
  }

  private preloadSingleImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to preload image: ${src}`));
      img.src = src;
    });
  }

  /**
   * Cancel loading task
   */
  cancelLoad(taskId: string): void {
    const task = this.loadingQueue.get(taskId);
    if (task && task.status === 'loading') {
      task.status = 'cancelled';
      this.loadingQueue.delete(taskId);
    }
  }

  /**
   * Get loading statistics
   */
  getLoadingStats(): { queued: number; loading: number; completed: number; failed: number } {
    const stats = { queued: 0, loading: 0, completed: 0, failed: 0 };
    
    this.loadingQueue.forEach(task => {
      stats[task.status as keyof typeof stats]++;
    });

    return stats;
  }

  private generateTaskId(): string {
    return `load_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

interface LoadTask {
  id: string;
  imageData: string;
  targetElement: HTMLImageElement;
  options: ProgressiveLoadOptions;
  status: 'queued' | 'loading' | 'completed' | 'failed' | 'cancelled';
  progress: number;
}

interface ProgressiveLoadOptions {
  enablePreview?: boolean;
  previewQuality?: number;
  intermediateQuality?: number;
  finalQuality?: number;
  onProgress?: (progress: number) => void;
}

/**
 * Lazy Loading Manager for images
 */
export class LazyLoadManager {
  private observer: IntersectionObserver;
  private loadedImages = new Set<HTMLImageElement>();

  constructor(options: IntersectionObserverInit = {}) {
    const defaultOptions: IntersectionObserverInit = {
      root: null,
      rootMargin: '50px',
      threshold: 0.1,
      ...options
    };

    this.observer = new IntersectionObserver(
      this.handleIntersection.bind(this),
      defaultOptions
    );
  }

  /**
   * Start observing an image for lazy loading
   */
  observe(img: HTMLImageElement, dataSrc: string): void {
    img.dataset.src = dataSrc;
    img.style.opacity = '0';
    img.style.transition = 'opacity 0.3s ease';
    this.observer.observe(img);
  }

  /**
   * Stop observing an image
   */
  unobserve(img: HTMLImageElement): void {
    this.observer.unobserve(img);
    this.loadedImages.delete(img);
  }

  private handleIntersection(entries: IntersectionObserverEntry[]): void {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const img = entry.target as HTMLImageElement;
        const src = img.dataset.src;
        
        if (src && !this.loadedImages.has(img)) {
          this.loadImage(img, src);
          this.loadedImages.add(img);
          this.observer.unobserve(img);
        }
      }
    });
  }

  private async loadImage(img: HTMLImageElement, src: string): Promise<void> {
    try {
      // Create a temporary image to load the source
      const tempImg = new Image();
      
      await new Promise<void>((resolve, reject) => {
        tempImg.onload = () => resolve();
        tempImg.onerror = () => reject(new Error('Failed to load image'));
        tempImg.src = src;
      });

      // Set the source and animate in
      img.src = src;
      img.style.opacity = '1';
    } catch (error) {
      console.error('Lazy load failed:', error);
      img.style.opacity = '1'; // Show placeholder/error state
    }
  }

  /**
   * Destroy the lazy load manager
   */
  destroy(): void {
    this.observer.disconnect();
    this.loadedImages.clear();
  }
}
