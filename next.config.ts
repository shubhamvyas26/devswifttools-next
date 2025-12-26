import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Optimize development performance
  ...(process.env.NODE_ENV === 'development' && {
    // Faster refresh in dev
    reactStrictMode: false, // Disable double-rendering in dev for speed
  }),

  // Image optimization
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },

  // Remove console.log in production
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },

  // Webpack optimizations
  webpack: (config, { dev, isServer }) => {
    // Development optimizations
    if (dev) {
      // Faster rebuilds with filesystem cache
      config.cache = {
        type: 'filesystem',
      };

      // Reduce module resolution time
      config.resolve.alias = {
        ...config.resolve.alias,
      };

      // Optimize codemirror imports
      config.optimization = {
        ...config.optimization,
        moduleIds: 'deterministic',
        runtimeChunk: 'single',
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            default: false,
            vendors: false,
            // Vendor chunk for node_modules
            vendor: {
              name: 'vendor',
              chunks: 'all',
              test: /node_modules/,
              priority: 20,
            },
            // Separate chunk for codemirror (heavy dependency)
            codemirror: {
              name: 'codemirror',
              test: /[\\/]node_modules[\\/](@codemirror|codemirror)[\\/]/,
              chunks: 'all',
              priority: 30,
            },
            // Common chunks
            common: {
              name: 'common',
              minChunks: 2,
              chunks: 'all',
              priority: 10,
              reuseExistingChunk: true,
              enforce: true,
            },
          },
        },
      };
    }

    return config;
  },

  // Experimental features for better performance
  experimental: {
    // Optimize package imports
    optimizePackageImports: ['lucide-react', '@codemirror/lang-json', '@codemirror/lang-xml', '@codemirror/lang-yaml'],

    // Faster server components
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },

  // Security headers
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
        ],
      },
    ];
  },

  // TypeScript strict mode
  typescript: {
    ignoreBuildErrors: false,
  },

  // ESLint strict mode - ignore warnings during builds
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Disable powered by header
  poweredByHeader: false,

  // Compress
  compress: true,

  // Generate ETags
  generateEtags: true,

  // Production source maps (set to false for production)
  productionBrowserSourceMaps: false,
};

export default nextConfig;
