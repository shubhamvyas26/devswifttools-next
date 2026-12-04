import { MetadataRoute } from 'next';
import { SITE_TOOLS } from '@/data/site-tools';

// Canonical pages only: the catalogue (SITE_TOOLS) is the source of truth for tool URLs.
// /settings is excluded because robots.txt blocks it.
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://devswifttools.com';
  const lastModified = new Date();
  const page = (path: string, priority: number, changeFrequency: 'weekly' | 'monthly' | 'yearly') => ({
    url: `${baseUrl}${path}`,
    lastModified,
    changeFrequency,
    priority,
  });

  return [
    page('', 1, 'weekly'),
    page('/docs', 0.8, 'weekly'),
    page('/blogs', 0.8, 'weekly'),
    page('/about', 0.5, 'monthly'),
    page('/privacy', 0.3, 'yearly'),
    page('/terms', 0.3, 'yearly'),
    ...SITE_TOOLS.map((t) => page(t.href, 0.9, 'monthly')),
  ];
}
