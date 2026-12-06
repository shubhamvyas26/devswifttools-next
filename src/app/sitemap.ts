import { MetadataRoute } from 'next';
import { SITE_TOOLS, TOOL_GROUPS, categoryHref } from '@/data/site-tools';
import { getArticleIndex } from '@/lib/blog-utils';
import { getPrep } from '@/lib/prep/load';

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
    page('/interview', 0.8, 'weekly'),
    ...getPrep().sections.filter((s) => Object.keys(s.articles).length > 0).flatMap((s) => [
      page(`/interview/${s.id}`, 0.8, 'weekly'),
      ...Object.values(s.articles).map((a) => page(a.href, 0.7, 'monthly')),
    ]),
    page('/feedback', 0.5, 'weekly'),
    page('/about', 0.5, 'monthly'),
    page('/privacy', 0.3, 'yearly'),
    page('/terms', 0.3, 'yearly'),
    ...TOOL_GROUPS.map((g) => page(categoryHref(g.id), 0.7, 'weekly')),
    ...SITE_TOOLS.map((t) => page(t.href, t.alias ? 0.6 : 0.9, 'monthly')),
    ...getArticleIndex().map(([, href]) => page(href, 0.7, 'monthly')),
  ];
}
