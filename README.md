# PastPerfect

A modern, professional photo enhancement application built with TypeScript, featuring progressive loading, offline capabilities, and mobile optimization.

## 🚀 Features

- **Professional Enhancement**: Advanced photo restoration and enhancement
- **Progressive Loading**: Multi-stage image loading with quality scaling
- **Offline Capability**: Service Worker with comprehensive caching strategies
- **Mobile Optimized**: Touch gestures, responsive design, and PWA support
- **TypeScript Architecture**: Modular, type-safe codebase with proper separation of concerns
- **IndexedDB Caching**: Persistent image caching with TTL and cleanup
- **Enhancement History**: Save and manage enhancement preferences and history

## 🏗️ Architecture

### Module Structure

```
src/
├── ts/
│   ├── types/           # TypeScript type definitions
│   ├── core/            # Core application services
│   ├── ui/              # UI components and handlers
│   ├── ai/              # AI enhancement management
│   └── app/             # Main application entry
├── css/
│   ├── base.css         # Base styles and CSS variables
│   ├── components.css   # Component-specific styles
│   ├── mobile.css       # Mobile-first responsive styles
│   └── styles.css       # Main stylesheet with imports
└── ...
```

### Key Components

- **Event Manager**: Centralized event system for module communication
- **Cache Manager**: IndexedDB-based caching with TTL management
- **Storage Manager**: LocalStorage wrapper for preferences and history
- **Touch Handler**: Advanced touch gesture recognition for mobile
- **Progressive Loader**: Multi-quality image loading system
- **Enhancement Manager**: AI model management with fallback strategies

## 🛠️ Development Setup

### Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd pastperfect
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Development server**

   ```bash
   npm run dev
   ```

   Opens at `http://localhost:3000`

4. **Build for production**

   ```bash
   npm run build
   ```

5. **Preview production build**
   ```bash
   npm run serve
   ```

### Scripts

- `npm run build` - Build TypeScript and bundle for production
- `npm run build:ts` - Compile TypeScript only
- `npm run build:prod` - Production build with optimizations
- `npm run dev` - Start development server
- `npm run serve` - Preview production build
- `npm run type-check` - TypeScript type checking
- `npm run lint` - ESLint code linting
- `npm run lint:fix` - Fix ESLint issues
- `npm run clean` - Clean build directory
- `npm run watch` - Watch TypeScript compilation

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
VITE_GOOGLE_AI_API_KEY=your_google_ai_api_key_here
```

### API Keys

The application uses Google AI Studio API. Get your API key from:
https://aistudio.google.com/app/apikey

### PWA Configuration

The app is configured as a Progressive Web App with:

- Offline functionality via Service Worker
- App manifest for installation
- Multiple caching strategies
- Background sync capabilities

## 📱 Mobile Features

- **Touch Gestures**: Pinch to zoom, pan, tap, double-tap
- **Responsive Design**: Mobile-first CSS with breakpoints
- **Touch Feedback**: Visual feedback for touch interactions
- **Safe Area Support**: iOS notch and home indicator handling
- **Orientation Support**: Landscape and portrait optimizations

## 🔄 Caching Strategy

### IndexedDB Caching

- Enhanced images cached with TTL
- Automatic cleanup of expired entries
- Configurable cache size limits

### Service Worker Caching

- **Cache First**: Static assets, fonts, images
- **Network First**: API calls, dynamic content
- **Stale While Revalidate**: CSS, JavaScript files

## 🚦 Build Process

### TypeScript Compilation

- ES2020 target with modern browser support
- Strict type checking enabled
- Declaration files generated
- Source maps for debugging

### Vite Build Pipeline

- Modern bundling with code splitting
- Asset optimization and compression
- CSS preprocessing and minification
- Service Worker integration

### Asset Organization

```
dist/
├── js/          # JavaScript bundles
├── css/         # Compiled stylesheets
├── images/      # Optimized images
├── fonts/       # Web fonts
└── assets/      # Other static assets
```

## 🧪 Testing

Run the development server and test features:

1. **Image Upload**: Drag & drop or file selection
2. **Enhancement**: AI processing with progress indication
3. **Caching**: Check offline functionality
4. **Mobile**: Test touch gestures and responsiveness
5. **PWA**: Install app and test offline mode

## 📦 Deployment

### Static Hosting

Build files can be deployed to any static hosting service:

- Netlify
- Vercel
- GitHub Pages
- AWS S3 + CloudFront

### Build Commands

```bash
# Production build
npm run build:prod

# Deploy to hosting service
npm run build && cp -r dist/* /path/to/hosting/
```

## 🔍 Performance

### Optimization Features

- Lazy loading of non-critical resources
- Progressive image enhancement
- Efficient caching strategies
- Code splitting and tree shaking
- Compressed assets and minification

### Monitoring

- TypeScript compilation checks
- ESLint code quality
- Build size analysis
- Runtime performance metrics

## 🐛 Debugging

### Development Tools

- TypeScript source maps
- Browser DevTools integration
- Console logging for enhancement process
- Network tab for API monitoring

### Common Issues

- **API Key**: Ensure valid Google AI Studio API key
- **CORS**: Check browser CORS policy for API calls
- **Cache**: Clear browser cache if experiencing issues
- **Mobile**: Test on actual devices for touch functionality

## 📄 License

MIT License - See LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📚 Documentation

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Vite Guide](https://vitejs.dev/guide/)
- [Google AI Studio](https://aistudio.google.com/)
- [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
