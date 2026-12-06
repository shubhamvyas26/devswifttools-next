// Pure helpers for article navigation and read tracking (no fs, safe in client components).
import type { BlogStructure } from './blog-utils';

type Link = { href: string; title: string } | null;
const href = (topic: string, cat: string, slug: string) => `/blogs/${topic}/${cat}/${slug}`;

/** Previous and next article in the same topic/category, in list order. */
export function neighbors(s: BlogStructure, topic: string, cat: string, slug: string): { prev: Link; next: Link } {
  const posts = s[topic]?.[cat] ?? [];
  const i = posts.findIndex((p) => p.slug === slug);
  const at = (j: number): Link => (i >= 0 && posts[j] ? { href: href(topic, cat, posts[j].slug), title: posts[j].title } : null);
  return { prev: at(i - 1), next: at(i + 1) };
}

/** How many posts of one topic are in the read map (keys are article paths). */
export const readCount = (cats: BlogStructure[string], topic: string, read: Record<string, number>) =>
  Object.entries(cats).reduce((n, [cat, posts]) => n + posts.filter((p) => read[href(topic, cat, p.slug)]).length, 0);

// Read state lives in this browser only (privacy-first: nothing is sent to the server).
export const READ_KEY = 'dst-blog-read';
export const READ_EVENT = 'dst-blog-read';
export function loadRead(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(READ_KEY) ?? '{}'); } catch { return {}; }
}
export function markRead(path: string) {
  const read = loadRead();
  if (read[path]) return;
  read[path] = Date.now();
  localStorage.setItem(READ_KEY, JSON.stringify(read));
  window.dispatchEvent(new Event(READ_EVENT));
}
