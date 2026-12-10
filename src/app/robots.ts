import { MetadataRoute } from 'next';

// Crawlers may fetch scripts and styles (/_next) so they can render pages; only private routes are closed.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/settings', '/admin', '/profile', '/login', '/auth/', '/tools/not-found'] }],
    sitemap: 'https://www.devswifttools.com/sitemap.xml',
  };
}
