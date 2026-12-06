// Display names and learning order for data/blogs folders. Folder names are the URL segments.
import type { BlogStructure } from './blog-utils';

/** The Knowledge Hub path, in the order someone should learn it. Unlisted topics go last. */
export const TOPIC_ORDER = [
  'programming-languages',
  'data-structures-and-algorithms',
  'networking',
  'databases',
  'apis',
  'software-design',
  'security',
  'containers-and-cloud',
  'distributed-systems',
  'system-design',
  'banking-and-payments',
];

/** Category order inside a topic (foundations before advanced). Unlisted categories go last. */
const CATEGORY_ORDER = [
  'go', 'javascript', 'nodejs',
  'internet-basics', 'web-protocols', 'secure-transport',
  'sql', 'data-modeling', 'performance', 'in-memory-stores',
  'api-styles', 'building-apis',
  'principles', 'concurrency-patterns',
  'docker', 'cloud-networking',
  'foundations', 'data', 'messaging', 'scaling', 'resilience', 'operations',
  'scenarios', 'case-studies', 'interview-guides',
  'payments', 'banking-systems',
];

// Only names that sentence case gets wrong.
const LABELS: Record<string, string> = {
  apis: 'APIs',
  'api-styles': 'API styles',
  'building-apis': 'Building APIs',
  go: 'Go',
  javascript: 'JavaScript',
  nodejs: 'Node.js',
  sql: 'SQL',
  'in-memory-stores': 'In-memory stores',
};

export const label = (folder: string): string => {
  if (LABELS[folder]) return LABELS[folder];
  const s = folder.replace(/[-_]+/g, ' ').trim().toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const rankIn = (list: string[]) => (id: string) => list.indexOf(id) + 1 || list.length + 1;
const rank = rankIn(TOPIC_ORDER);
const catRank = rankIn(CATEGORY_ORDER);
const sortCats = (cats: BlogStructure[string]) =>
  Object.fromEntries(Object.entries(cats).sort(([a], [b]) => catRank(a) - catRank(b)));

/** Topics as map stops: learning order, empty topics dropped. */
export type TopicStop = { id: string; title: string; count: number; categories: { id: string; title: string }[] };

export function topicStops(s: BlogStructure): TopicStop[] {
  return Object.entries(s)
    .map(([id, cats]) => ({
      id,
      title: label(id),
      count: Object.values(cats).reduce((n, posts) => n + posts.length, 0),
      categories: Object.keys(sortCats(cats)).map((c) => ({ id: c, title: label(c) })),
    }))
    .filter((t) => t.count > 0)
    .sort((a, b) => rank(a.id) - rank(b.id));
}

/** The same structure with topics in learning order (for lists). */
export const ordered = (s: BlogStructure): BlogStructure =>
  Object.fromEntries(Object.entries(s).sort(([a], [b]) => rank(a) - rank(b)).map(([t, cats]) => [t, sortCats(cats)]));
