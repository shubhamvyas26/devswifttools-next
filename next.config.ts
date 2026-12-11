import { learnRedirects } from './src/lib/learn/redirects.ts';
import type { NextConfig } from 'next';

// Written by `npm run prep:check`: old blog URLs -> new prep articles.

const nextConfig: NextConfig = {
  // React strict mode for better development experience
  reactStrictMode: process.env.NODE_ENV === 'production',

  // Image optimization
  images: {
    // Cloudflare bills image resizing per transformation; the remote images are small avatars and logos.
    unoptimized: true,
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

    // Browser-only tool libraries: they run only in the browser, but their dynamic
    // imports still became server chunks (~15 MB), pushing the Cloudflare Worker past
    // its startup CPU limit. Resolve them to an empty module on the server.
    if (isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        'heic-to': false,
        'gpt-tokenizer': false,
        mermaid: false,
        'tesseract.js': false,
        '@imgly/background-removal': false,
        openpgp: false,
        xlsx: false, // only the table worker reads workbooks
        // PDF, resume, SVG and format tools: imported on click in the browser only.
        'pdfjs-dist': false,
        '@cantoo/pdf-lib': false,
        '@pdf-lib/fontkit': false,
        docx: false,
        svgo: false,
        prettier: false,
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

  async redirects() {
    return [
      // Sign-in cookies and OAuth callbacks live on www (NEXTAUTH_URL), so keep one host.
      { source: '/:path*', has: [{ type: 'host', value: 'devswifttools.com' }], destination: 'https://www.devswifttools.com/:path*', permanent: true },
      // The studios were folded into the editors and single tools.
      { source: '/tools/pdf-studio', destination: '/tools/pdf-editor', permanent: true },
      { source: '/tools/csv-studio', destination: '/tools/csv-sort-filter', permanent: true },
      // Games moved from /games to /arcade.
      { source: '/games', destination: '/arcade', permanent: true },
      { source: '/games/:path*', destination: '/arcade/:path*', permanent: true },
      { source: '/tools/spin-the-wheel', destination: '/arcade/spin-the-wheel', permanent: true },
      { source: '/community', destination: '/learn', permanent: true },
      { source: '/community/:path*', destination: '/learn', permanent: true },
      // The old resume builder pages now point at the tool.
      { source: '/resume-builder', destination: '/tools/resume-builder', permanent: true },
      { source: '/resume-builder/:path*', destination: '/tools/resume-builder', permanent: true },
      { source: '/resume-builder-console', destination: '/tools/resume-builder', permanent: true },
      { source: '/resources', destination: '/learn', permanent: true },
      // Old /blogs and /interview URLs, one hop to the lesson or its subject.
      ...learnRedirects(),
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
            value: 'camera=(self), microphone=(self), geolocation=(), browsing-topics=()',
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
