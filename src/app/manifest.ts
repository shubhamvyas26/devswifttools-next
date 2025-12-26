import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'DevSwiftTools - Free Developer Tools',
    short_name: 'DevSwiftTools',
    description: 'Free online developer tools including JSON formatter, XML formatter, converters, generators, and more. Privacy-first, client-side processing.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8FAFC',
    theme_color: '#6366F1',
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/favicon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/favicon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    categories: ['developer tools', 'utilities', 'productivity'],
  };
}
