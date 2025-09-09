import type { TouchGesture } from '../types/index.js';

/**
 * Touch Gesture Handler for enhanced mobile interactions
 */
export class TouchGestureHandler {
  private element: HTMLElement;
  private isActive = false;
  private touches: Touch[] = [];
  private lastTap = 0;
  private callbacks: Map<string, Function[]> = new Map();
  private currentGesture: Partial<TouchGesture> = {};
  private initialDistance = 0;
  private initialScale = 1;

  constructor(element: HTMLElement) {
    this.element = element;
    this.init();
  }

  private init(): void {
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    this.element.addEventListener('touchcancel', this.handleTouchEnd.bind(this), { passive: false });
  }

  /**
   * Register callback for gesture events
   */
  on(gestureType: TouchGesture['type'], callback: (gesture: TouchGesture) => void): void {
    if (!this.callbacks.has(gestureType)) {
      this.callbacks.set(gestureType, []);
    }
    this.callbacks.get(gestureType)!.push(callback);
  }

  /**
   * Remove callback for gesture events
   */
  off(gestureType: TouchGesture['type'], callback?: (gesture: TouchGesture) => void): void {
    if (!callback) {
      this.callbacks.delete(gestureType);
      return;
    }

    const callbacks = this.callbacks.get(gestureType);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index !== -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private handleTouchStart(event: TouchEvent): void {
    event.preventDefault();
    this.isActive = true;
    this.touches = Array.from(event.touches);

    const touch = this.touches[0];
    this.currentGesture = {
      startX: touch.clientX,
      startY: touch.clientY,
      currentX: touch.clientX,
      currentY: touch.clientY,
      deltaX: 0,
      deltaY: 0,
      scale: 1
    };

    // Check for double tap
    const now = Date.now();
    if (now - this.lastTap < 300) {
      this.emitGesture('double-tap');
    }
    this.lastTap = now;

    // Initialize pinch gesture
    if (this.touches.length === 2) {
      this.initialDistance = this.getDistance(this.touches[0], this.touches[1]);
      this.initialScale = 1;
    }
  }

  private handleTouchMove(event: TouchEvent): void {
    if (!this.isActive) return;
    
    event.preventDefault();
    this.touches = Array.from(event.touches);

    const touch = this.touches[0];
    this.currentGesture.currentX = touch.clientX;
    this.currentGesture.currentY = touch.clientY;
    this.currentGesture.deltaX = touch.clientX - this.currentGesture.startX!;
    this.currentGesture.deltaY = touch.clientY - this.currentGesture.startY!;

    if (this.touches.length === 2) {
      // Pinch gesture
      const distance = this.getDistance(this.touches[0], this.touches[1]);
      this.currentGesture.scale = distance / this.initialDistance;
      this.currentGesture.type = 'pinch';
      this.emitGesture('pinch');
    } else if (this.touches.length === 1) {
      // Pan gesture
      const moveThreshold = 10;
      if (Math.abs(this.currentGesture.deltaX!) > moveThreshold || 
          Math.abs(this.currentGesture.deltaY!) > moveThreshold) {
        this.currentGesture.type = 'pan';
        this.emitGesture('pan');
      }
    }
  }

  private handleTouchEnd(event: TouchEvent): void {
    if (!this.isActive) return;

    this.touches = Array.from(event.touches);

    if (this.touches.length === 0) {
      // Check for tap gesture
      const moveThreshold = 10;
      if (this.currentGesture.type !== 'pan' && 
          this.currentGesture.type !== 'pinch' &&
          Math.abs(this.currentGesture.deltaX!) < moveThreshold &&
          Math.abs(this.currentGesture.deltaY!) < moveThreshold) {
        this.currentGesture.type = 'tap';
        this.emitGesture('tap');
      }

      this.isActive = false;
      this.currentGesture = {};
    }
  }

  private getDistance(touch1: Touch, touch2: Touch): number {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  private emitGesture(type: TouchGesture['type']): void {
    const gesture: TouchGesture = {
      type,
      startX: this.currentGesture.startX || 0,
      startY: this.currentGesture.startY || 0,
      currentX: this.currentGesture.currentX || 0,
      currentY: this.currentGesture.currentY || 0,
      deltaX: this.currentGesture.deltaX || 0,
      deltaY: this.currentGesture.deltaY || 0,
      scale: this.currentGesture.scale || 1
    };

    const callbacks = this.callbacks.get(type);
    if (callbacks) {
      callbacks.forEach(callback => callback(gesture));
    }
  }

  /**
   * Destroy the gesture handler
   */
  destroy(): void {
    this.element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
    this.element.removeEventListener('touchmove', this.handleTouchMove.bind(this));
    this.element.removeEventListener('touchend', this.handleTouchEnd.bind(this));
    this.element.removeEventListener('touchcancel', this.handleTouchEnd.bind(this));
    this.callbacks.clear();
  }
}

/**
 * Enhanced image viewer with touch gestures
 */
export class TouchImageViewer {
  private container: HTMLElement;
  private image: HTMLImageElement;
  private gestureHandler: TouchGestureHandler;
  private scale = 1;
  private translateX = 0;
  private translateY = 0;
  private maxScale = 5;
  private minScale = 0.5;

  constructor(container: HTMLElement, image: HTMLImageElement) {
    this.container = container;
    this.image = image;
    this.gestureHandler = new TouchGestureHandler(container);
    this.init();
  }

  private init(): void {
    this.container.style.overflow = 'hidden';
    this.container.style.position = 'relative';
    this.image.style.transition = 'transform 0.3s ease';
    this.image.style.transformOrigin = 'center center';

    this.gestureHandler.on('pinch', this.handlePinch.bind(this));
    this.gestureHandler.on('pan', this.handlePan.bind(this));
    this.gestureHandler.on('double-tap', this.handleDoubleTap.bind(this));
  }

  private handlePinch(gesture: TouchGesture): void {
    let newScale = this.scale * gesture.scale;
    newScale = Math.max(this.minScale, Math.min(this.maxScale, newScale));
    
    this.scale = newScale;
    this.updateTransform();
  }

  private handlePan(gesture: TouchGesture): void {
    if (this.scale > 1) {
      this.translateX += gesture.deltaX * 0.5;
      this.translateY += gesture.deltaY * 0.5;
      this.constrainPan();
      this.updateTransform();
    }
  }

  private handleDoubleTap(): void {
    if (this.scale === 1) {
      this.scale = 2;
      this.translateX = 0;
      this.translateY = 0;
    } else {
      this.scale = 1;
      this.translateX = 0;
      this.translateY = 0;
    }
    this.updateTransform();
  }

  private constrainPan(): void {
    const containerRect = this.container.getBoundingClientRect();
    const imageRect = this.image.getBoundingClientRect();
    
    const maxTranslateX = Math.max(0, (imageRect.width * this.scale - containerRect.width) / 2);
    const maxTranslateY = Math.max(0, (imageRect.height * this.scale - containerRect.height) / 2);
    
    this.translateX = Math.max(-maxTranslateX, Math.min(maxTranslateX, this.translateX));
    this.translateY = Math.max(-maxTranslateY, Math.min(maxTranslateY, this.translateY));
  }

  private updateTransform(): void {
    this.image.style.transform = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
  }

  /**
   * Reset image to default position and scale
   */
  reset(): void {
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
    this.updateTransform();
  }

  /**
   * Zoom to specific scale
   */
  zoomTo(scale: number): void {
    this.scale = Math.max(this.minScale, Math.min(this.maxScale, scale));
    this.translateX = 0;
    this.translateY = 0;
    this.updateTransform();
  }

  /**
   * Destroy the image viewer
   */
  destroy(): void {
    this.gestureHandler.destroy();
  }
}
