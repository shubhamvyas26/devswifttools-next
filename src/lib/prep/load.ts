import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import matter from 'gray-matter';
import { parse } from 'yaml';
import { splitBody } from './markers.ts';
import { fillStep } from './narrate.ts';
import { LANGS, type Approach, type Article, type Kind, type Lang, type Prep, type Question, type Section, type Stop, type StepsSpec, type Trace } from './types.ts';

const KINDS: Kind[] = ['problem', 'design', 'concept'];
const MARKERS = ['trace', 'solution', 'diagram', 'quiz'];
const EXT: Record<Lang, string> = { py: 'py', java: 'java', cpp: 'cpp', js: 'js', go: 'go' };
const yaml = (file: string): unknown => (fs.existsSync(file) ? parse(fs.readFileSync(file, 'utf8')) : undefined);
const read = (file: string): string => fs.readFileSync(file, 'utf8');
const dirs = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

export function loadPrep(root: string, blogsRoot: string): Prep {
  const errors: string[] = [];
  const claims = new Map<string, string[]>();
  const sectionDefs = (yaml(path.join(root, 'sections.yaml')) ?? []) as { id: string; title: string; blurb: string }[];
  const sections: Section[] = sectionDefs.map((d) => ({ id: d.id, title: d.title, blurb: d.blurb, stops: [], articles: {} }));
  const links: [string, string][] = [];

  for (const sec of sections) {
    const dir = path.join(root, sec.id);
    const err = (slug: string, msg: string) => errors.push(`${sec.id}${slug ? '/' + slug : ''}: ${msg}`);
    try {
      const raw = yaml(path.join(dir, 'path.yaml')) ?? [];
      if (!Array.isArray(raw) || !raw.every((s) => s && typeof s === 'object' && Array.isArray(s.articles ?? []))) throw new Error('path.yaml must be a list of stops with article lists');
      sec.stops = (raw as Stop[]).map((s) => ({ id: s.id, title: s.title, articles: s.articles ?? [] }));
    } catch (e) {
      err('', `path.yaml: ${(e as Error).message}`);
    }
    const folders = dirs(dir);
    const seenStop = new Set<string>();
    const inStops = new Map<string, number>();
    for (const stop of sec.stops) {
      if (seenStop.has(stop.id)) err('', `duplicate stop id ${stop.id}`);
      seenStop.add(stop.id);
      for (const slug of stop.articles) {
        inStops.set(slug, (inStops.get(slug) ?? 0) + 1);
        if (!folders.includes(slug)) err(slug, `listed in stop ${stop.id} but has no folder`);
      }
    }
    for (const slug of folders) {
      const n = inStops.get(slug) ?? 0;
      if (n === 0) err(slug, 'not in any stop of path.yaml');
      if (n > 1) err(slug, 'in more than one stop');
      try {
        const a = loadArticle(sec.id, slug, path.join(dir, slug), (m) => err(slug, m));
        if (a) sec.articles[slug] = a;
      } catch (e) {
        err(slug, `could not load: ${(e as Error).message}`);
      }
    }
  }

  function loadArticle(section: string, slug: string, dir: string, err: (m: string) => void): Article | undefined {
    if (!fs.existsSync(path.join(dir, 'index.md'))) return void err('missing index.md');
    const { data: fm, content: body } = matter(read(path.join(dir, 'index.md')));
    const href = `/interview/${section}/${slug}`;
    for (const k of ['title', 'description']) if (!isStr(fm[k])) err(`frontmatter: ${k} is required`);
    if (!KINDS.includes(fm.kind)) err('frontmatter: kind must be problem, design or concept');
    const updated = fm.updated instanceof Date ? fm.updated.toISOString().slice(0, 10) : String(fm.updated ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) err('frontmatter: updated must be YYYY-MM-DD');
    if (fm.kind === 'problem') {
      if (!['Easy', 'Medium', 'Hard'].includes(fm.difficulty)) err('frontmatter: problem needs difficulty Easy, Medium or Hard');
      if (!isStr(fm.pattern)) err('frontmatter: problem needs pattern');
    }
    if (fm.replaces !== undefined && !Array.isArray(fm.replaces)) err('frontmatter: replaces must be a list');
    const replaces: string[] = Array.isArray(fm.replaces) ? fm.replaces : [];
    for (const r of replaces) {
      if (!/^\/blogs\/[^/]+\/[^/]+\/[^/]+$/.test(r)) err(`replaces: ${r} is not /blogs/<topic>/<category>/<slug>`);
      else if (!fs.existsSync(path.join(blogsRoot, `${r.slice('/blogs/'.length)}.md`))) err(`replaces: ${r} does not exist in blogs`);
      claims.set(r, [...(claims.get(r) ?? []), href]);
    }
    const hints: string[] = Array.isArray(fm.hints) ? fm.hints : [];
    if (fm.hints !== undefined && !Array.isArray(fm.hints)) err('frontmatter: hints must be a list');
    if (hints.length && (fm.kind !== 'problem' || hints.length > 3 || !hints.every(isStr))) err('frontmatter: hints are 1 to 3 strings, problems only');

    const quiz = (yaml(path.join(dir, 'quiz.yaml')) ?? []) as Question[];
    if (!Array.isArray(quiz) || quiz.length < 2 || quiz.length > 3) err('quiz.yaml: needs 2 or 3 questions');
    else quiz.forEach((q, i) => {
      if (!q || typeof q !== 'object') err(`quiz.yaml: question ${i + 1} must be a mapping`);
      else if (!isStr(q.q) || !isStr(q.why) || !Array.isArray(q.options) || q.options.length < 2) err(`quiz.yaml: question ${i + 1} needs q, why and at least 2 options`);
      else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) err(`quiz.yaml: question ${i + 1} answer out of range`);
    });

    const approaches: Record<string, Approach> = {};
    const diagrams: Article['diagrams'] = {};
    const steps = (yaml(path.join(dir, 'steps.yaml')) ?? {}) as Record<string, StepsSpec>;
    const all = splitBody(body);
    const segs = all.filter((s): s is Extract<typeof s, { marker: string }> => 'marker' in s);
    const quizAt = segs.filter((s) => s.marker === 'quiz');
    if (quizAt.length !== 1) err('quiz marker must appear exactly once');
    else if (all.at(-1) !== quizAt[0]) err('quiz must be last');
    const approach = (id: string): Approach => (approaches[id] ??= { id, code: Object.fromEntries(LANGS.map((l) => [l, ''])) as Record<Lang, string> });
    for (const s of segs) {
      const at = `line ${s.line}: ${s.marker}`;
      if (!MARKERS.includes(s.marker)) { err(`unknown marker ${at}`); continue; }
      if (s.marker === 'solution' || s.marker === 'trace') {
        const id = s.attrs.approach;
        if (!id) { err(`${at} needs approach=`); continue; }
        const a = approach(id);
        if (s.marker === 'solution') {
          for (const l of LANGS) {
            const f = path.join(dir, 'solutions', `${id}.${EXT[l]}`);
            if (fs.existsSync(f)) a.code[l] = read(f); else err(`missing solutions/${id}.${EXT[l]}`);
          }
        } else {
          const f = path.join(dir, 'traces', `${id}.json`);
          if (!fs.existsSync(f)) { err(`missing traces/${id}.json`); continue; }
          if (!steps[id]) { err(`steps.yaml has no key ${id}`); continue; }
          let trace: Trace;
          try { trace = JSON.parse(read(f)) as Trace; } catch (e) { err(`traces/${id}.json is not valid JSON: ${(e as Error).message}`); continue; }
          if (!Array.isArray(trace?.steps)) { err(`traces/${id}.json has no steps array`); continue; }
          const say: string[] = [];
          trace.steps.forEach((st, i) => {
            try { say.push(fillStep(steps[id], st, i)); } catch (e) { err(`trace ${id} step ${i + 1}: ${(e as Error).message}`); }
          });
          a.trace = { ...trace, say };
          a.view = steps[id].view;
        }
      } else if (s.marker === 'diagram') {
        const n = s.attrs.name;
        if (!n) { err(`${at} needs name=`); continue; }
        const base = path.join(dir, 'diagrams', n);
        const files = [`${base}.mmd`, `${base}.svg`, `${base}.dark.svg`];
        const gone = files.filter((f) => !fs.existsSync(f));
        if (gone.length) { gone.forEach((f) => err(`missing diagrams/${path.basename(f)}`)); continue; }
        const sha = crypto.createHash('sha1').update(fs.readFileSync(files[0])).digest('hex');
        const [light, dark] = [read(files[1]), read(files[2])];
        for (const [svg, f] of [[light, files[1]], [dark, files[2]]]) if (!svg.startsWith(`<!-- src-sha1: ${sha} -->`)) err(`stale diagram diagrams/${path.basename(f)}: re-render it`);
        diagrams[n] = { light, dark };
      }
    }
    if (/!\[[^\]]*\]\((?!http)/.test(body)) err('images are not supported yet: add serving with the first article that needs one');
    for (const m of body.matchAll(/\]\((\/interview(?:\/[^)\s#]*)?)/g)) links.push([`${section}/${slug}`, m[1]]);

    return { section, slug, href, title: fm.title, description: fm.description, kind: fm.kind, difficulty: fm.difficulty, pattern: fm.pattern, updated, replaces, hints, body, quiz, approaches, diagrams };
  }

  for (const [from, link] of links) {
    const [sec, slug, ...rest] = link.replace(/^\/interview\/?/, '').split('/').filter(Boolean);
    const s = sections.find((x) => x.id === sec);
    if (sec && (!s || rest.length || (slug && !s.articles[slug]))) errors.push(`${from}: unknown link ${link}`);
  }
  for (const [p, hrefs] of claims) if (hrefs.length > 1) errors.push(`${hrefs[1].slice('/interview/'.length)}: ${p} claimed twice (also by ${hrefs[0]})`);
  const redirects = [...claims].map(([source, [destination]]) => ({ source, destination, permanent: true as const })).sort((a, b) => (a.source < b.source ? -1 : 1));
  return { sections, redirects, errors };
}

let cached: Prep | undefined;
export function getPrep(): Prep {
  // Dev re-reads content on every request so new or edited articles show without a restart.
  if (!cached || process.env.NODE_ENV === 'development') {
    const p = loadPrep(path.join(process.cwd(), 'content/interview'), path.join(process.cwd(), 'data/blogs'));
    if (p.errors.length) throw new Error(p.errors.join('\n'));
    cached = p;
  }
  return cached;
}

export const replacedBlogPaths = (): Set<string> => new Set(getPrep().redirects.map((r) => r.source));

export const prepSearchIndex = (): [title: string, href: string, section: string][] =>
  getPrep().sections.flatMap((s) => Object.values(s.articles).map((a): [string, string, string] => [a.title, a.href, s.title]));
