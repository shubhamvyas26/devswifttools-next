import type { NextConfig } from 'next';
import { existsSync, readFileSync } from 'node:fs';

// Written by `npm run prep:check`: old blog URLs -> new prep articles.
const prepRedirects = existsSync('content/interview/redirects.json') ? JSON.parse(readFileSync('content/interview/redirects.json', 'utf8')) : [];

const nextConfig: NextConfig = {
  // React strict mode for better development experience
  reactStrictMode: process.env.NODE_ENV === 'production',

  // Image optimization
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'logo.clearbit.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        pathname: '/**',
      },
    ],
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

  // The community board is paused: its code and data stay, visitors go to the prep hub.
  async redirects() {
    return [
      { source: '/interview/community/:path*', destination: '/interview', permanent: false },
      { source: '/interview/contribute/:path*', destination: '/interview', permanent: false },
      { source: '/interview/contribute', destination: '/interview', permanent: false },
      { source: '/interview/moderation/:path*', destination: '/interview', permanent: false },
      { source: '/interview/moderation', destination: '/interview', permanent: false },
      { source: '/community', destination: '/interview', permanent: false },
      { source: '/community/:path*', destination: '/interview', permanent: false },
      // The old resume builder pages now point at the tool.
      { source: '/resume-builder', destination: '/tools/resume-builder', permanent: true },
      { source: '/resume-builder/:path*', destination: '/tools/resume-builder', permanent: true },
      { source: '/resume-builder-console', destination: '/tools/resume-builder', permanent: true },
      // The old downloads page now lives in the Knowledge Hub.
      { source: '/resources', destination: '/interview#downloads', permanent: false },
      ...prepRedirects,
    ];
  },

  // Rewrite rules for diagram images
  async rewrites() {
    return [
      {
        source: '/diagrams/:path*',
        destination: '/api/diagrams/:path*',
      },
    ];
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
