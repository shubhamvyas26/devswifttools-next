import { MetadataRoute } from 'next';
import { SITE_TOOLS, TOOL_GROUPS, categoryHref } from '@/data/site-tools';
import { loadSubjects } from '@/lib/learn/load';
import { SITE } from '@/components/seo/StructuredData';
import { GAMES } from '@/lib/games/registry';

// Canonical pages only: the catalogue (SITE_TOOLS) is the source of truth for tool URLs.
// /settings is excluded because robots.txt blocks it.
// lastmod only where a real date exists (lessons): a build timestamp on every URL is ignored by Google.
// changefreq and priority are omitted because Google ignores both.
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, lastModified?: string) => ({ url: `${SITE}${path}`, ...(lastModified ? { lastModified } : {}) });
  const subjects = loadSubjects();
  return [
    ...['', '/docs', '/learn', '/interview', '/quiz', '/arcade', ...GAMES.map((g) => `/arcade/${g.slug}`), '/contribute', '/feedback', '/about', '/privacy', '/terms'].map((p) => page(p)),
    page('/tools'),
    ...TOOL_GROUPS.map((g) => page(categoryHref(g.id))),
    ...SITE_TOOLS.map((t) => page(t.href)),
    ...subjects.map((s) => page(s.href)),
    ...subjects.flatMap((s) => s.modules.flatMap((m) => m.lessons.map((l) => page(l.href, l.updated || undefined)))),
  ];
}
