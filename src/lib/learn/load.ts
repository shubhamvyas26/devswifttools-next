import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { parse } from 'yaml';
import { FORMATS, LEVELS, type Lesson, type LessonMeta, type Module, type Resource, type Stop, type Subject } from './types.ts';

const ROOT = path.join(process.cwd(), 'content/learn');
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''));
const yamlFile = <T>(file: string, fallback: T): T => (fs.existsSync(file) ? ((parse(fs.readFileSync(file, 'utf8')) as T) ?? fallback) : fallback);

function need(where: string, ok: unknown, problem: string): asserts ok {
  if (!ok) throw new Error(`${where}: ${problem}`);
}

type Parsed = { meta: LessonMeta; body: string; draft: boolean };
function readLesson(root: string, subject: string, slug: string): Parsed | null {
  const file = path.join(root, subject, `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, 'utf8'));
  const at = `${subject}/${slug}.md`;
  need(at, typeof data.title === 'string' && data.title, 'missing title');
  need(at, data.status === 'published' || data.status === 'draft', `status must be published or draft, got ${data.status}`);
  need(at, LEVELS.includes(data.level), `bad level ${data.level}`);
  if (data.source) need(at, data.source.title && data.source.url && data.source.licence, 'source needs title, url, licence');
  const meta: LessonMeta = {
    subject, slug, title: data.title, summary: String(data.summary ?? ''), level: data.level, updated: day(data.updated),
    href: `/learn/${subject}/${slug}`, ...(data.source ? { source: data.source } : {}),
  };
  return { meta, body: content.replace(/^\s*#\s+[^\n]*\n/, ''), draft: data.status === 'draft' };
}

function readResources(where: string, list: Resource[]): Resource[] {
  list.forEach((r, i) => {
    const at = `${where}[${i}]`;
    need(at, r.title && r.url, 'needs title and url');
    need(at, FORMATS.includes(r.format), `bad format ${r.format}`);
    need(at, LEVELS.includes(r.level), `bad level ${r.level}`);
    need(at, r.reuse === 'link' || r.reuse === 'adapt', `bad reuse ${r.reuse}`);
    r.checked = day(r.checked);
  });
  return list;
}

const cache = new Map<string, Subject[]>();
/** Subjects in subjects.yaml order; drops any with no published lesson and no resource. */
export function loadSubjects(root = ROOT): Subject[] {
  const hit = cache.get(root);
  // dev re-reads content so new or edited lessons show without a server restart
  if (hit && process.env.NODE_ENV === "production") return hit;
  const out: Subject[] = [];
  for (const s of yamlFile<Omit<Subject, 'modules' | 'resources' | 'href'>[]>(path.join(root, 'subjects.yaml'), [])) {
    const dir = path.join(root, s.id);
    const paths = yamlFile<{ id: string; title: string; lessons: string[] }[]>(path.join(dir, 'path.yaml'), []);
    const listed = new Set(paths.flatMap((m) => m.lessons));
    if (fs.existsSync(dir))
      for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.md')))
        need(`${s.id}/${f}`, listed.has(f.slice(0, -3)), 'not listed in path.yaml');
    const modules: Module[] = paths
      .map((m) => ({
        id: m.id, title: m.title,
        lessons: m.lessons.map((slug) => {
          const l = readLesson(root, s.id, slug);
          need(`${s.id}/path.yaml`, l, `lesson ${slug} has no file`);
          return l;
        }).filter((l) => !l.draft).map((l) => l.meta),
      }))
      .filter((m) => m.lessons.length);
    const resources = readResources(`${s.id}/resources.yaml`, yamlFile<Resource[]>(path.join(dir, 'resources.yaml'), []));
    if (modules.length || resources.length) out.push({ ...s, modules, resources, href: `/learn/${s.id}` });
  }
  cache.set(root, out);
  return out;
}

/** Null for a draft or a missing lesson. */
export function loadLesson(subject: string, slug: string, root = ROOT): Lesson | null {
  if (!/^[\w-]+$/.test(subject) || !/^[\w-]+$/.test(slug)) return null;
  const l = readLesson(root, subject, slug);
  return l && !l.draft ? { ...l.meta, body: l.body } : null;
}

export const lessonParams = (root = ROOT) =>
  loadSubjects(root).flatMap((s) => s.modules.flatMap((m) => m.lessons.map((l) => ({ subject: s.id, lesson: l.slug }))));

/** Previous and next published lesson in path order, across module boundaries. */
export function neighbors(subject: Subject, slug: string): { prev: LessonMeta | null; next: LessonMeta | null } {
  const all = subject.modules.flatMap((m) => m.lessons);
  const i = all.findIndex((l) => l.slug === slug);
  return i < 0 ? { prev: null, next: null } : { prev: all[i - 1] ?? null, next: all[i + 1] ?? null };
}

export const interviewStops = (root = ROOT): Stop[] => yamlFile<Stop[]>(path.join(root, 'interview.yaml'), []);

export const loadDirectories = (root = ROOT): Resource[] =>
  readResources('directories.yaml', yamlFile<Resource[]>(path.join(root, 'directories.yaml'), []));

/** Every published lesson as [title, href, subject title], for site search. */
export const siteIndex = (root = ROOT): [string, string, string][] =>
  loadSubjects(root).flatMap((s) => s.modules.flatMap((m) => m.lessons.map((l): [string, string, string] => [l.title, l.href, s.title])));
