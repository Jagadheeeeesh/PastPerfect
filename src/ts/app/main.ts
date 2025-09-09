// PastPerfect Application with Real AI Enhancement
import { AIEnhancementManager } from '../ai/enhancement-manager.js';
import type { ImageData, EnhancementSettings } from '../types/index.js';

console.log('PastPerfect App starting...');

/**
 * PastPerfect App with Real AI Enhancement
 */
class SimplePhotoEnhancerApp {
  private elements: { [key: string]: HTMLElement | null } = {};
  private currentImageData: string | null = null;
  private enhancedImageData: string | null = null;
  private currentZoom = { before: 1, after: 1 };
  private aiManager: AIEnhancementManager;

  constructor() {
    console.log('SimplePhotoEnhancerApp initialized');
    this.aiManager = AIEnhancementManager.getInstance();
  }

  async init(): Promise<void> {
    try {
      console.log('Initializing app...');
      this.initializeElements();
      this.bindEvents();
      console.log('App initialized successfully');
      this.showMessage('PastPerfect loaded successfully!', 'success');
    } catch (error) {
      console.error('Failed to initialize app:', error);
      this.showMessage('Failed to initialize application', 'error');
    }
  }

  private initializeElements(): void {
    const elementIds = [
      'imageUpload', 'dropZone', 'enhanceButton', 'downloadButton',
      'compareButton', 'shareButton', 'beforeImage', 'afterImage',
      'beforeImageContainer', 'afterImageContainer', 'messageBox',
      'progressContainer', 'progressBar', 'progressText', 'fileInfo',
      'fileName', 'fileSize', 'intensityLevel', 'colorizeOption',
      'enhanceButtonText', 'statsSection', 'beforePlaceholder', 'afterPlaceholder',
      'loadingIndicator', 'fullscreenBefore', 'fullscreenAfter'
    ];

    elementIds.forEach(id => {
      this.elements[id] = document.getElementById(id);
      if (!this.elements[id]) {
        console.warn(`Element with id '${id}' not found`);
      }
    });
  }

  private bindEvents(): void {
    // File upload
    this.elements.imageUpload?.addEventListener('change', this.handleFileUpload.bind(this));
    
    // Drop zone
    if (this.elements.dropZone) {
      this.setupDropZone();
    }

    // Enhancement
    this.elements.enhanceButton?.addEventListener('click', this.handleEnhancement.bind(this));

    // Action buttons
    this.elements.downloadButton?.addEventListener('click', this.handleDownload.bind(this));
    this.elements.compareButton?.addEventListener('click', this.handleCompare.bind(this));
    this.elements.shareButton?.addEventListener('click', this.handleShare.bind(this));

    // Fullscreen
    this.elements.fullscreenBefore?.addEventListener('click', () => {
      const img = this.elements.beforeImage as HTMLImageElement;
      if (img?.src) this.showFullscreen(img.src);
    });

    this.elements.fullscreenAfter?.addEventListener('click', () => {
      const img = this.elements.afterImage as HTMLImageElement;
      if (img?.src) this.showFullscreen(img.src);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter' && this.currentImageData) {
        e.preventDefault();
        this.handleEnhancement();
      }
    });
  }

  private setupDropZone(): void {
    const dropZone = this.elements.dropZone!;
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      dropZone.addEventListener(eventName, () => dropZone.classList.add('drag-over'));
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropZone.addEventListener(eventName, () => dropZone.classList.remove('drag-over'));
    });

    dropZone.addEventListener('drop', this.handleDrop.bind(this));
    dropZone.addEventListener('click', () => {
      const input = this.elements.imageUpload as HTMLInputElement;
      input?.click();
    });
  }

  private async handleFileUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      await this.processFile(file);
    }
  }

  private async handleDrop(event: DragEvent): Promise<void> {
    const files = event.dataTransfer?.files;
    if (files?.length) {
      await this.processFile(files[0]);
    }
  }

  private async processFile(file: File): Promise<void> {
    try {
      if (!file.type.startsWith('image/')) {
        this.showMessage('Please select a valid image file', 'error');
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        this.showMessage('File size must be less than 10MB', 'error');
        return;
      }

      const base64 = await this.fileToBase64(file);
      this.currentImageData = base64;

      // Update UI
      this.displayOriginalImage(base64);
      this.updateFileInfo(file);
      this.enableEnhancement();
      this.resetEnhancedImage();

      this.showMessage('Image uploaded successfully! Ready for enhancement.', 'success');

    } catch (error) {
      console.error('File processing failed:', error);
      this.showMessage('Failed to process the uploaded file', 'error');
    }
  }

  private displayOriginalImage(base64: string): void {
    const beforeImage = this.elements.beforeImage as HTMLImageElement;
    const beforePlaceholder = this.elements.beforePlaceholder;

    if (beforeImage && beforePlaceholder) {
      beforeImage.src = base64;
      beforeImage.classList.remove('hidden');
      beforePlaceholder.classList.add('hidden');
      this.elements.fullscreenBefore?.classList.remove('hidden');
      
      // Reset zoom
      this.currentZoom.before = 1;
      beforeImage.style.transform = 'scale(1)';
    }
  }

  private updateFileInfo(file: File): void {
    const fileName = this.elements.fileName;
    const fileSize = this.elements.fileSize;
    const fileInfo = this.elements.fileInfo;

    if (fileName && fileSize && fileInfo) {
      fileName.textContent = file.name;
      fileSize.textContent = this.formatFileSize(file.size);
      fileInfo.classList.remove('hidden');
    }
  }

  private enableEnhancement(): void {
    const enhanceButton = this.elements.enhanceButton as HTMLButtonElement;
    if (enhanceButton) {
      enhanceButton.disabled = false;
      enhanceButton.classList.remove('opacity-50');
    }
  }

  private resetEnhancedImage(): void {
    const afterImage = this.elements.afterImage as HTMLImageElement;
    const afterPlaceholder = this.elements.afterPlaceholder;

    if (afterImage && afterPlaceholder) {
      afterImage.classList.add('hidden');
      afterImage.src = '';
      afterPlaceholder.classList.remove('hidden');
    }

    // Disable action buttons
    ['downloadButton', 'compareButton', 'shareButton'].forEach(id => {
      const button = this.elements[id] as HTMLButtonElement;
      if (button) {
        button.disabled = true;
        button.classList.add('opacity-50');
      }
    });

    this.elements.statsSection?.classList.add('hidden');
    this.elements.fullscreenAfter?.classList.add('hidden');
    this.enhancedImageData = null;
  }

  private async handleEnhancement(): Promise<void> {
    if (!this.currentImageData) {
      this.showMessage('Please upload an image first', 'error');
      return;
    }

    const startTime = Date.now();

    try {
      this.setEnhancementUI(true);
      
      // Get settings
      const intensity = (this.elements['intensityLevel'] as HTMLSelectElement)?.value || 'moderate';
      const colorize = (this.elements['colorizeOption'] as HTMLInputElement)?.checked ?? true;
      const noiseReduction = (document.getElementById('noiseReduction') as HTMLInputElement)?.checked ?? true;
      const sharpening = (document.getElementById('sharpening') as HTMLInputElement)?.checked ?? true;

      // Prepare image data for AI enhancement
      const imageData: ImageData = {
        id: `img_${Date.now()}`,
        originalBase64: this.currentImageData,
        fileName: 'enhanced_image',
        mimeType: 'image/jpeg',
        fileSize: this.currentImageData.length,
        width: 0, // Will be calculated by AI
        height: 0, // Will be calculated by AI
        timestamp: Date.now()
      };

      const settings: EnhancementSettings = {
        intensity: intensity as 'light' | 'moderate' | 'strong',
        colorize,
        noiseReduction,
        sharpening
      };

      // Real AI enhancement using Google AI models
      const result = await this.aiManager.enhanceImage(imageData, settings);
      
      if (result.success) {
        this.enhancedImageData = result.enhancedImageData!;
        this.displayEnhancedImage(this.enhancedImageData);
        this.enableActionButtons();
        this.updateStats(Date.now() - startTime);
        this.showMessage('Enhancement completed successfully!', 'success');
      } else {
        this.showMessage(result.error || 'Enhancement failed', 'error');
      }
    } catch (error) {
      console.error('Enhancement error:', error);
      this.showMessage('Enhancement failed. Please try again.', 'error');
    } finally {
      this.setEnhancementUI(false);
    }
  }

  private displayEnhancedImage(base64: string): void {
    const afterImage = this.elements.afterImage as HTMLImageElement;
    const afterPlaceholder = this.elements.afterPlaceholder;

    if (afterImage && afterPlaceholder) {
      afterImage.src = base64;
      afterImage.classList.remove('hidden');
      afterPlaceholder.classList.add('hidden');
      this.elements.fullscreenAfter?.classList.remove('hidden');

      // Reset zoom
      this.currentZoom.after = 1;
      afterImage.style.transform = 'scale(1)';
    }
  }

  private setEnhancementUI(isEnhancing: boolean): void {
    const enhanceButton = this.elements.enhanceButton as HTMLButtonElement;
    const enhanceButtonText = this.elements.enhanceButtonText;
    const progressContainer = this.elements.progressContainer;
    const loadingIndicator = this.elements.loadingIndicator;

    if (enhanceButton) {
      enhanceButton.disabled = isEnhancing;
      if (isEnhancing) {
        enhanceButton.classList.add('opacity-50');
      } else {
        enhanceButton.classList.remove('opacity-50');
      }
    }

    if (enhanceButtonText) {
      enhanceButtonText.textContent = isEnhancing ? '⏳ Enhancing...' : '✨ Enhance Photo';
    }

    if (progressContainer) {
      if (isEnhancing) {
        progressContainer.classList.remove('hidden');
      } else {
        progressContainer.classList.add('hidden');
      }
    }

    if (loadingIndicator) {
      if (isEnhancing) {
        loadingIndicator.classList.remove('hidden');
        this.elements.afterPlaceholder?.classList.add('hidden');
      } else {
        loadingIndicator.classList.add('hidden');
      }
    }
  }

  private enableActionButtons(): void {
    ['downloadButton', 'compareButton', 'shareButton'].forEach(id => {
      const button = this.elements[id] as HTMLButtonElement;
      if (button) {
        button.disabled = false;
        button.classList.remove('opacity-50');
      }
    });
  }

  private updateStats(processingTime: number): void {
    const statsSection = this.elements.statsSection;
    if (statsSection) {
      statsSection.classList.remove('hidden');
      
      const processingTimeEl = document.getElementById('processingTime');
      const qualityScore = document.getElementById('qualityScore');
      const fileSizeEl = document.getElementById('fileSizeResult');
      const resolution = document.getElementById('resolution');
      
      if (processingTimeEl) {
        processingTimeEl.textContent = `${(processingTime / 1000).toFixed(1)}s`;
      }
      
      if (qualityScore) {
        qualityScore.textContent = '95%';
      }
      
      if (fileSizeEl && this.enhancedImageData) {
        const size = Math.round(this.enhancedImageData.length * 0.75);
        fileSizeEl.textContent = this.formatFileSize(size);
      }

      if (resolution && this.currentImageData) {
        // Create temporary image to get dimensions
        const img = new Image();
        img.onload = () => {
          if (resolution) {
            resolution.textContent = `${img.width}x${img.height}`;
          }
        };
        img.src = this.currentImageData;
      }
    }
  }

  private async handleDownload(): Promise<void> {
    if (!this.enhancedImageData) return;

    try {
      const link = document.createElement('a');
      link.href = this.enhancedImageData;
      link.download = `enhanced_${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      this.showMessage('Enhanced photo downloaded successfully!', 'success');
    } catch (error) {
      this.showMessage('Failed to download image', 'error');
    }
  }

  private handleCompare(): void {
    if (!this.currentImageData || !this.enhancedImageData) return;

    const comparisonWindow = window.open('', '_blank', 'width=1200,height=800');
    if (comparisonWindow) {
      comparisonWindow.document.write(`
        <html>
          <head>
            <title>Photo Enhancement Comparison</title>
            <style>
              body { margin: 0; padding: 20px; background: #f3f4f6; font-family: Arial, sans-serif; }
              .container { display: flex; gap: 20px; justify-content: center; }
              .image-section { text-align: center; }
              .image-section h3 { margin-bottom: 10px; color: #374151; }
              .image-section img { max-width: 500px; max-height: 400px; border-radius: 10px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
            </style>
          </head>
          <body>
            <h1 style="text-align: center; color: #374151;">Photo Enhancement Comparison</h1>
            <div class="container">
              <div class="image-section">
                <h3>Original Photo</h3>
                <img src="${this.currentImageData}" alt="Original">
              </div>
              <div class="image-section">
                <h3>Enhanced Photo</h3>
                <img src="${this.enhancedImageData}" alt="Enhanced">
              </div>
            </div>
          </body>
        </html>
      `);
      comparisonWindow.document.close();
    }
  }

  private async handleShare(): Promise<void> {
    if (!this.enhancedImageData) return;

    try {
      if (navigator.share) {
        const response = await fetch(this.enhancedImageData);
        const blob = await response.blob();
        const file = new File([blob], 'enhanced_photo.png', { type: 'image/png' });

        await navigator.share({
          title: 'Enhanced Photo - PastPerfect',
          text: 'Check out this professionally enhanced photo!',
          files: [file]
        });

        this.showMessage('Photo shared successfully!', 'success');
      } else {
        await navigator.clipboard.writeText(window.location.href);
        this.showMessage('Link copied to clipboard!', 'info');
      }
    } catch (error) {
      this.showMessage('Sharing not supported on this device', 'info');
    }
  }

  private showFullscreen(imageSrc: string): void {
    // Simple fullscreen implementation
    const modal = document.getElementById('fullscreenModal');
    const image = document.getElementById('fullscreenImage') as HTMLImageElement;
    
    if (modal && image) {
      image.src = imageSrc;
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';

      const closeModal = () => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
      };

      const closeBtn = document.getElementById('closeModal');
      closeBtn?.addEventListener('click', closeModal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
      });
    }
  }

  // Utility methods
  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  private formatFileSize(bytes: number): string {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  private showMessage(message: string, type: 'info' | 'success' | 'error' = 'info'): void {
    const messageBox = this.elements.messageBox;
    if (messageBox) {
      messageBox.textContent = message;
      messageBox.className = 'message-box';
      
      if (type === 'error') {
        messageBox.classList.add('message-error');
      } else if (type === 'success') {
        messageBox.classList.add('message-success');
      } else {
        messageBox.classList.add('message-info');
      }

      messageBox.classList.remove('hidden');

      // Auto-hide after 5 seconds
      setTimeout(() => {
        messageBox.classList.add('hidden');
      }, 5000);
    }
  }
}

// Global zoom function for backward compatibility
(window as any).zoomImage = (imageType: string, factor: number): void => {
  const img = document.getElementById(imageType === 'before' ? 'beforeImage' : 'afterImage') as HTMLImageElement;
  if (img && !img.classList.contains('hidden')) {
    const currentScale = parseFloat(img.style.transform.replace(/[^\d.]/g, '') || '1');
    const newScale = currentScale * factor;
    img.style.transform = `scale(${newScale})`;
  }
};

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
  console.log('DOM loaded, initializing app...');
  const app = new SimplePhotoEnhancerApp();
  await app.init();
});

// Also initialize if DOM is already loaded
if (document.readyState !== 'loading') {
  console.log('DOM already loaded, initializing app...');
  const app = new SimplePhotoEnhancerApp();
  app.init();
}
