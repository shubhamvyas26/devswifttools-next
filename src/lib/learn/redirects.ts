import fs from 'node:fs';
import path from 'node:path';
import { loadLesson } from './load.ts';

type Redirect = { source: string; destination: string; permanent: boolean };

/**
 * Old /blogs and /interview URLs → their lesson (308) or, for drafts, their subject page (307),
 * so a link survives until the lesson is published. One hop: data/learn-url-map.json is already chained.
 */
export function learnRedirects(root = path.join(process.cwd(), 'content/learn'), mapFile = path.join(process.cwd(), 'data/learn-url-map.json')): Redirect[] {
  const map = JSON.parse(fs.readFileSync(mapFile, 'utf8')) as Record<string, { subject: string; slug: string }>;
  const sections = new Map<string, string>();
  const out: Redirect[] = Object.entries(map).map(([source, { subject, slug }]) => {
    const section = /^\/interview\/[^/]+/.exec(source)?.[0];
    if (section && !sections.has(section)) sections.set(section, subject);
    const lesson = loadLesson(subject, slug, root);
    return lesson ? { source, destination: lesson.href, permanent: true } : { source, destination: `/learn/${subject}`, permanent: false };
  });
  for (const [source, subject] of sections) out.push({ source, destination: `/learn/${subject}`, permanent: false });
  out.push(
    { source: '/blogs', destination: '/learn', permanent: true },
    { source: '/blogs/:path*', destination: '/learn', permanent: true },
  );
  return out;
}
