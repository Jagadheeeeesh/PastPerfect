// Service Worker for PastPerfect App
const CACHE_NAME = 'pastperfect-v1.0.0';
const CACHE_URLS = [
  '/',
  '/index.html',
  '/dist/css/styles.css',
  '/dist/js/app.js',
  '/manifest.json',
  'https://cdn.tailwindcss.com/3.4.1',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:wght@400;700&display=swap'
];

// Enhanced caching strategies
const STRATEGIES = {
  CACHE_FIRST: 'cache-first',
  NETWORK_FIRST: 'network-first',
  STALE_WHILE_REVALIDATE: 'stale-while-revalidate'
};

// Route configurations
const ROUTES = [
  { pattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/, strategy: STRATEGIES.CACHE_FIRST },
  { pattern: /\.(?:js|css)$/, strategy: STRATEGIES.STALE_WHILE_REVALIDATE },
  { pattern: /^https:\/\/fonts\.googleapis\.com/, strategy: STRATEGIES.CACHE_FIRST },
  { pattern: /^https:\/\/cdn\.tailwindcss\.com/, strategy: STRATEGIES.CACHE_FIRST },
  { pattern: /^\/$/, strategy: STRATEGIES.NETWORK_FIRST }
];

// Install event
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching app shell');
        return cache.addAll(CACHE_URLS);
      })
      .then(() => {
        console.log('[SW] App shell cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Failed to cache app shell:', error);
      })
  );
});

// Activate event
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('[SW] Service worker activated');
        return self.clients.claim();
      })
  );
});

// Fetch event with enhanced caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip Chrome extensions and other non-http(s) requests
  if (!request.url.startsWith('http')) {
    return;
  }

  // Find matching route strategy
  const route = ROUTES.find(route => route.pattern.test(request.url));
  const strategy = route ? route.strategy : STRATEGIES.NETWORK_FIRST;

  event.respondWith(handleRequest(request, strategy));
});

// Enhanced request handling with different strategies
async function handleRequest(request, strategy) {
  try {
    switch (strategy) {
      case STRATEGIES.CACHE_FIRST:
        return await cacheFirst(request);
      
      case STRATEGIES.NETWORK_FIRST:
        return await networkFirst(request);
      
      case STRATEGIES.STALE_WHILE_REVALIDATE:
        return await staleWhileRevalidate(request);
      
      default:
        return await networkFirst(request);
    }
  } catch (error) {
    console.error('[SW] Request handling failed:', error);
    return await handleOffline(request);
  }
}

// Cache first strategy
async function cacheFirst(request) {
  const cachedResponse = await caches.match(request);
  
  if (cachedResponse) {
    return cachedResponse;
  }
  
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    console.log('[SW] Network request failed, no cache available');
    throw error;
  }
}

// Network first strategy
async function networkFirst(request) {
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('[SW] Network failed, trying cache...');
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    throw error;
  }
}

// Stale while revalidate strategy
async function staleWhileRevalidate(request) {
  const cachedResponse = await caches.match(request);
  
  // Background update
  const networkResponsePromise = fetch(request)
    .then(async (networkResponse) => {
      if (networkResponse.status === 200) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch((error) => {
      console.log('[SW] Background update failed:', error);
    });

  // Return cached version immediately if available
  if (cachedResponse) {
    return cachedResponse;
  }
  
  // If no cache, wait for network
  return await networkResponsePromise;
}

// Handle offline scenarios
async function handleOffline(request) {
  const url = new URL(request.url);
  
  // Return cached main page for navigation requests
  if (request.mode === 'navigate') {
    const cachedResponse = await caches.match('/index.html');
    if (cachedResponse) {
      return cachedResponse;
    }
  }
  
  // Return offline page or error response
  return new Response(
    JSON.stringify({
      error: 'You are offline',
      message: 'This feature requires an internet connection'
    }),
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers: {
        'Content-Type': 'application/json'
      }
    }
  );
}

// Background sync for failed enhancement requests
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync triggered:', event.tag);
  
  if (event.tag === 'enhance-image') {
    event.waitUntil(processEnhancementQueue());
  }
});

// Process queued enhancement requests when online
async function processEnhancementQueue() {
  try {
    // Get queued requests from IndexedDB
    const queuedRequests = await getQueuedEnhancements();
    
    for (const request of queuedRequests) {
      try {
        await retryEnhancement(request);
        await removeFromQueue(request.id);
      } catch (error) {
        console.error('[SW] Failed to process queued enhancement:', error);
      }
    }
  } catch (error) {
    console.error('[SW] Failed to process enhancement queue:', error);
  }
}

// Retry enhancement request
async function retryEnhancement(enhancementRequest) {
  const response = await fetch('/api/enhance', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(enhancementRequest.data)
  });
  
  if (!response.ok) {
    throw new Error(`Enhancement failed: ${response.status}`);
  }
  
  // Notify the main app about successful enhancement
  const clients = await self.clients.matchAll();
  clients.forEach(client => {
    client.postMessage({
      type: 'ENHANCEMENT_COMPLETED',
      data: {
        requestId: enhancementRequest.id,
        result: response.json()
      }
    });
  });
}

// Mock functions for IndexedDB operations (implement as needed)
async function getQueuedEnhancements() {
  // Return queued enhancement requests from IndexedDB
  return [];
}

async function removeFromQueue(requestId) {
  // Remove processed request from IndexedDB queue
  console.log('[SW] Removing from queue:', requestId);
}

// Push notification handling
self.addEventListener('push', (event) => {
  console.log('[SW] Push message received');
  
  if (event.data) {
    const data = event.data.json();
    
    const options = {
      body: data.body || 'Your photo enhancement is ready!',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge.png',
      tag: 'enhancement-complete',
      requireInteraction: true,
      actions: [
        {
          action: 'view',
          title: 'View Result'
        },
        {
          action: 'dismiss',
          title: 'Dismiss'
        }
      ]
    };
    
    event.waitUntil(
      self.registration.showNotification(data.title || 'Photo Enhancement Complete', options)
    );
  }
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event.action);
  
  event.notification.close();
  
  if (event.action === 'view') {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        // Focus existing window or open new one
        const client = clients.find(c => c.visibilityState === 'visible');
        if (client) {
          client.focus();
        } else {
          self.clients.openWindow('/');
        }
      })
    );
  }
});

// Message handling from main app
self.addEventListener('message', (event) => {
  console.log('[SW] Message received:', event.data);
  
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'QUEUE_ENHANCEMENT') {
    // Queue enhancement request for background sync
    queueEnhancementRequest(event.data.payload);
  }
});

// Queue enhancement request for later processing
async function queueEnhancementRequest(enhancementData) {
  try {
    // Store in IndexedDB for background sync
    console.log('[SW] Queuing enhancement request for background sync');
    
    // Register for background sync
    await self.registration.sync.register('enhance-image');
  } catch (error) {
    console.error('[SW] Failed to queue enhancement request:', error);
  }
}

console.log('[SW] Service worker script loaded');