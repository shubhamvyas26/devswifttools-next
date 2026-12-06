import { MetadataRoute } from 'next';
import { SITE_TOOLS, TOOL_GROUPS, categoryHref } from '@/data/site-tools';
import { loadSubjects, siteIndex } from '@/lib/learn/load';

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
    page('/learn', 0.8, 'weekly'),
    page('/interview', 0.8, 'weekly'),
    page('/feedback', 0.5, 'weekly'),
    page('/about', 0.5, 'monthly'),
    page('/privacy', 0.3, 'yearly'),
    page('/terms', 0.3, 'yearly'),
    ...TOOL_GROUPS.map((g) => page(categoryHref(g.id), 0.7, 'weekly')),
    ...SITE_TOOLS.map((t) => page(t.href, t.alias ? 0.6 : 0.9, 'monthly')),
    ...loadSubjects().map((s) => page(s.href, 0.7, 'weekly')),
    ...siteIndex().map(([, href]) => page(href, 0.7, 'monthly')),
  ];
}
