import type { ImageData, EnhancementSettings, EnhancementResult, AIModel, ProgressStep } from '../types/index.js';
import { EventManager } from '../core/event-manager.js';
import { CacheManager } from '../cache-manager.js';

/**
 * AI Enhancement Manager with model fallback and retry logic
 */
export class AIEnhancementManager {
  private static instance: AIEnhancementManager;
  private readonly eventManager = EventManager.getInstance();
  private readonly cacheManager = CacheManager.getInstance();
  private readonly apiKey: string;
  
  private models: AIModel[] = [
    {
      id: 'gemini-2.5-flash-image-preview',
      name: 'Gemini 2.5 Flash',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent',
      priority: 1,
      isAvailable: true
    },
    {
      id: 'gemini-2.0-flash-preview-image-generation',
      name: 'Gemini 2.0 Flash',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent',
      priority: 2,
      isAvailable: true
    },
    {
      id: 'imagen-3.0-generate-002',
      name: 'Imagen 3.0',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:generateContent',
      priority: 3,
      isAvailable: true
    }
  ];

  private constructor() {
    this.apiKey = import.meta.env.VITE_GOOGLE_AI_API_KEY;
    if (!this.apiKey) {
      throw new Error('VITE_GOOGLE_AI_API_KEY environment variable is not set');
    }
  }

  static getInstance(): AIEnhancementManager {
    if (!AIEnhancementManager.instance) {
      AIEnhancementManager.instance = new AIEnhancementManager();
    }
    return AIEnhancementManager.instance;
  }

  /**
   * Enhance image with AI
   */
  async enhanceImage(
    imageData: ImageData,
    settings: EnhancementSettings
  ): Promise<EnhancementResult> {
    const startTime = Date.now();
    
    this.eventManager.emit('enhancement-started', { 
      imageId: imageData.id, 
      settings 
    });

    try {
      // Check cache first
      const cached = await this.cacheManager.getCached(imageData, settings);
      if (cached) {
        this.eventManager.emit('enhancement-completed', {
          imageId: imageData.id,
          result: cached
        });
        return cached;
      }

      // Start enhancement process
      const result = await this.performEnhancement(imageData, settings);
      
      // Cache the result
      if (result.success && result.enhancedImageData) {
        await this.cacheManager.setCached(imageData, settings, result);
      }

      this.eventManager.emit('enhancement-completed', {
        imageId: imageData.id,
        result
      });

      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      this.eventManager.emit('enhancement-failed', {
        imageId: imageData.id,
        error: errorMessage
      });

      return {
        success: false,
        processingTime: Date.now() - startTime,
        qualityScore: 0,
        error: errorMessage
      };
    }
  }

  private async performEnhancement(
    imageData: ImageData,
    settings: EnhancementSettings
  ): Promise<EnhancementResult> {
    const startTime = Date.now();
    const base64Data = this.getBase64Data(imageData.originalBase64);
    const prompt = this.generatePrompt(settings);

    // Sort models by priority and availability
    const availableModels = this.models
      .filter(model => model.isAvailable)
      .sort((a, b) => a.priority - b.priority);

    let lastError: Error | null = null;

    for (const model of availableModels) {
      try {
        this.emitProgress(imageData.id, {
          progress: 20,
          text: `Trying ${model.name}...`,
          timestamp: Date.now()
        });

        const result = await this.callAIModel(model, prompt, base64Data, imageData.mimeType);
        
        if (result) {
          model.lastUsed = Date.now();
          
          return {
            success: true,
            enhancedImageData: result,
            processingTime: Date.now() - startTime,
            qualityScore: this.calculateQualityScore(settings),
            modelUsed: model.name
          };
        }
      } catch (error) {
        console.warn(`Model ${model.name} failed:`, error);
        lastError = error instanceof Error ? error : new Error('Unknown error');
        
        // Mark model as temporarily unavailable if it fails multiple times
        if (error instanceof Error && error.message.includes('quota')) {
          model.isAvailable = false;
          setTimeout(() => {
            model.isAvailable = true;
          }, 60000); // Re-enable after 1 minute
        }
      }
    }

    throw lastError || new Error('All AI models failed to enhance the image');
  }

  private async callAIModel(
    model: AIModel,
    prompt: string,
    base64Data: string,
    mimeType: string
  ): Promise<string | null> {
    const url = `${model.endpoint}?key=${this.apiKey}`;

    if (model.id.includes('imagen-3.0')) {
      return this.callImagenModel(url, prompt, base64Data);
    } else {
      return this.callGeminiModel(url, prompt, base64Data, mimeType);
    }
  }

  private async callGeminiModel(
    url: string,
    prompt: string,
    base64Data: string,
    mimeType: string
  ): Promise<string | null> {
    const payload = {
      contents: [{
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Data
            }
          }
        ]
      }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE']
      }
    };

    const maxRetries = 3;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(`API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
        }

        const result = await response.json();
        const candidate = result?.candidates?.[0];
        
        if (!candidate) {
          throw new Error('No valid candidate found in API response');
        }

        const imagePart = candidate.content?.parts?.find((p: any) => p.inlineData);
        const enhancedBase64Data = imagePart?.inlineData?.data;
        const enhancedMimeType = imagePart?.inlineData?.mimeType;

        if (!enhancedBase64Data || !enhancedMimeType) {
          throw new Error('Generated image data is missing from API response');
        }

        return `data:${enhancedMimeType};base64,${enhancedBase64Data}`;

      } catch (error) {
        if (attempt === maxRetries - 1) throw error;
        
        // Exponential backoff
        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
        await this.sleep(delay);
      }
    }

    return null;
  }

  private async callImagenModel(
    url: string,
    prompt: string,
    base64Data: string
  ): Promise<string | null> {
    const payload = {
      instances: { 
        prompt: prompt, 
        image: { bytesBase64Encoded: base64Data } 
      },
      parameters: { sampleCount: 1 }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status} - ${response.statusText}`);
    }

    const result = await response.json();
    const enhancedBase64Data = result?.predictions?.[0]?.bytesBase64Encoded;

    if (!enhancedBase64Data) {
      throw new Error('Generated image data is missing from API response');
    }

    return `data:image/png;base64,${enhancedBase64Data}`;
  }

  private generatePrompt(settings: EnhancementSettings): string {
    let prompt = "Enhance this photograph with professional restoration. ";

    // Add intensity-specific instructions
    switch (settings.intensity) {
      case 'light':
        prompt += "Apply subtle improvements while maintaining the original character and authenticity. ";
        break;
      case 'strong':
        prompt += "Apply comprehensive restoration with significant improvements to quality and detail. ";
        break;
      default:
        prompt += "Apply moderate enhancement balancing restoration quality with authenticity. ";
    }

    // Add feature-specific instructions
    if (settings.colorize) {
      prompt += "Add realistic, period-appropriate colorization with natural, muted tones. ";
    }

    if (settings.noiseReduction) {
      prompt += "Reduce noise and grain while preserving important details. ";
    }

    if (settings.sharpening) {
      prompt += "Enhance sharpness and clarity of important features. ";
    }

    prompt += "Preserve authenticity while improving overall image quality and visual appeal.";

    return prompt;
  }

  private calculateQualityScore(settings: EnhancementSettings): number {
    // Simple quality score calculation based on settings
    let baseScore = 85;
    
    if (settings.intensity === 'strong') baseScore += 10;
    if (settings.intensity === 'light') baseScore -= 5;
    if (settings.colorize) baseScore += 5;
    if (settings.noiseReduction) baseScore += 3;
    if (settings.sharpening) baseScore += 2;

    return Math.min(100, Math.max(70, baseScore + Math.random() * 10));
  }

  private getBase64Data(dataUrl: string): string {
    const parts = dataUrl.split(',');
    if (parts.length !== 2 || !parts[1]) {
      throw new Error('Invalid data URL format');
    }
    return parts[1];
  }

  private emitProgress(imageId: string, progress: ProgressStep): void {
    this.eventManager.emit('enhancement-progress', { imageId, progress });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get model statistics
   */
  getModelStats(): AIModel[] {
    return [...this.models];
  }

  /**
   * Reset model availability
   */
  resetModelAvailability(): void {
    this.models.forEach(model => {
      model.isAvailable = true;
    });
  }
}
