// One-off: data/blogs + content/interview -> content/learn. Kept for the record.
// Run: node --experimental-strip-types scripts/learn/migrate.ts
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { parse, stringify } from 'yaml';

const SUBJECT_OF: [string, string][] = [
  ['/blogs/data-structures-and-algorithms', 'dsa'],
  ['/blogs/software-design/principles', 'lld'],
  ['/blogs/software-design/concurrency-patterns', 'concurrency'],
  ['/blogs/system-design', 'system-design'],
  ['/blogs/banking-and-payments', 'system-design'],
  ['/blogs/distributed-systems', 'distributed-systems'],
  ['/blogs/databases', 'databases'],
  ['/blogs/networking', 'networking'],
  ['/blogs/apis', 'web'],
  ['/blogs/security', 'security'],
  ['/blogs/containers-and-cloud', 'devops'],
  ['/blogs/programming-languages/go', 'go'],
  ['/blogs/programming-languages/javascript', 'javascript'],
  ['/blogs/programming-languages/nodejs', 'nodejs'],
  ['/interview/dsa', 'dsa'],
  ['/interview/lld', 'lld'],
  ['/interview/hld', 'system-design'],
];

export function subjectFor(oldPath: string): string {
  const hit = SUBJECT_OF.find(([p]) => oldPath === p || oldPath.startsWith(p + '/'));
  if (!hit) throw new Error(`no subject for ${oldPath}`);
  return hit[1];
}

export const newSlug = (file: string) => path.basename(file, '.md').replace(/^\d+-/, '');

const PREP_LANG: [string, string][] = [['go', 'go'], ['js', 'javascript'], ['py', 'python'], ['java', 'java']];
/** Prep article body -> plain markdown: solutions become four adjacent code blocks; traces and quizzes go. */
export function prepToMarkdown(body: string, dir: string, slug: string): string {
  return body.split('\n').map((line) => {
    const m = /^::([a-z]+)(?:\{([^}]*)\})?\s*$/.exec(line);
    if (!m) return line;
    const attrs = Object.fromEntries((m[2] ?? '').split(/\s+/).filter(Boolean).map((kv) => kv.split('=')));
    if (m[1] === 'solution')
      return PREP_LANG.map(([ext, lang]) => {
        const f = path.join(dir, 'solutions', `${attrs.approach}.${ext}`);
        return fs.existsSync(f) ? '```' + lang + '\n' + fs.readFileSync(f, 'utf8').trimEnd() + '\n```' : '';
      }).filter(Boolean).join('\n\n');
    if (m[1] === 'diagram') return `![${attrs.name}](/diagrams/prep/${slug}/${attrs.name}.svg)`;
    return null;
  }).filter((l) => l !== null).join('\n');
}

const CATEGORY_ORDER = ['go', 'javascript', 'nodejs', 'internet-basics', 'web-protocols', 'secure-transport', 'sql', 'data-modeling', 'performance', 'in-memory-stores', 'api-styles', 'building-apis', 'principles', 'concurrency-patterns', 'docker', 'cloud-networking', 'foundations', 'data', 'messaging', 'scaling', 'resilience', 'operations', 'scenarios', 'case-studies', 'interview-guides', 'payments', 'banking-systems'];
const LABELS: Record<string, string> = { apis: 'APIs', 'api-styles': 'API styles', 'building-apis': 'Building APIs', go: 'Go', javascript: 'JavaScript', nodejs: 'Node.js', sql: 'SQL', 'in-memory-stores': 'In-memory stores' };
const label = (f: string) => LABELS[f] ?? ((s) => s.charAt(0).toUpperCase() + s.slice(1))(f.replace(/[-_]+/g, ' ').trim().toLowerCase());
const catRank = (c: string) => CATEGORY_ORDER.indexOf(c) + 1 || 99;
const byNumber = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export const SUBJECTS: { id: string; title: string; blurb: string }[] = [
  { id: 'dsa', title: 'DSA and problem solving', blurb: 'Big-O, the core data structures, and the patterns behind the problems interviews ask.' },
  { id: 'lld', title: 'LLD, OOP and design patterns', blurb: 'Modelling objects, SOLID, and the patterns that keep classes easy to change.' },
  { id: 'system-design', title: 'HLD and system design', blurb: 'From requirements to a design that scales: caching, queues, storage and trade-offs.' },
  { id: 'networking', title: 'Networking and internet protocols', blurb: 'How bytes move between machines, from DNS and TCP to HTTP and TLS.' },
  { id: 'os', title: 'Operating systems, Linux and computer architecture', blurb: 'Processes, memory, file systems and the machine underneath.' },
  { id: 'databases', title: 'Databases and storage engines', blurb: 'Storage, indexing, transactions and how to pick a database.' },
  { id: 'distributed-systems', title: 'Distributed systems and consensus', blurb: 'Consistency, replication, consensus and what breaks when there is more than one machine.' },
  { id: 'compilers', title: 'Compilers, interpreters and programming language theory', blurb: 'Lexers, parsers, type systems and building a language.' },
  { id: 'languages', title: 'Programming languages', blurb: 'Free books and references for Python, Rust, C++, Java, TypeScript and more.' },
  { id: 'go', title: 'Go', blurb: 'Go from goroutines and channels to the scheduler, generics and profiling.' },
  { id: 'javascript', title: 'JavaScript', blurb: 'The language, its event loop and the parts that trip people up.' },
  { id: 'nodejs', title: 'Node.js', blurb: 'Node internals, streams, the event loop and running Node in production.' },
  { id: 'concurrency', title: 'Concurrency, memory management and runtimes', blurb: 'Threads, locks, memory models and garbage collectors.' },
  { id: 'security', title: 'Cryptography and application security', blurb: 'Crypto primitives, authentication and the attacks to defend against.' },
  { id: 'performance', title: 'Performance engineering and observability', blurb: 'Profiling, metrics, tracing and finding where the time goes.' },
  { id: 'testing', title: 'Testing, software engineering and code quality', blurb: 'Tests, reviews, Git and the habits of maintainable code.' },
  { id: 'devops', title: 'DevOps, cloud and platform engineering', blurb: 'Containers, Kubernetes, CI/CD and infrastructure as code.' },
  { id: 'math', title: 'Mathematics, theory and formal methods', blurb: 'Discrete maths, proofs, probability and formal verification.' },
  { id: 'web', title: 'Web development, APIs and application engineering', blurb: 'The web platform, API styles and building backends.' },
  { id: 'data-engineering', title: 'Data engineering and stream processing', blurb: 'Pipelines, event streaming and batch processing.' },
  { id: 'tooling', title: 'Build systems, tooling and developer productivity', blurb: 'Shells, editors, build tools and reproducible setups.' },
  { id: 'embedded', title: 'Embedded systems and hardware', blurb: 'From logic gates to RTOS and real boards.' },
  { id: 'ai', title: 'AI, machine learning and data science foundations', blurb: 'The maths and practice of machine learning.' },
];
const WITH_LESSONS = new Set(['go', 'javascript', 'nodejs', 'dsa', 'lld', 'system-design', 'distributed-systems']);
const PUBLISHED = ['/blogs/distributed-systems/foundations/', '/blogs/distributed-systems/data/'];

function main() {
  const root = process.cwd(), out = path.join(root, 'content/learn');
  const map: Record<string, { subject: string; slug: string }> = {};
  const used = new Map<string, Set<string>>();
  const modules = new Map<string, { id: string; title: string; lessons: string[]; rank: number }[]>();
  const firstSentence = (md: string) => (md.replace(/```[\s\S]*?```/g, '').replace(/^#.*$/gm, '').replace(/[*_`>#\[\]]/g, '').trim().match(/^[^\n]*?[.!?](\s|$)/)?.[0] ?? '').trim();

  const place = (oldPath: string, file: string, fm: Record<string, unknown>, body: string, mod: { id: string; title: string; rank: number }) => {
    const subject = subjectFor(oldPath);
    const taken = used.get(subject) ?? used.set(subject, new Set()).get(subject)!;
    let slug = newSlug(file);
    if (taken.has(slug)) { console.log(`clash: ${subject}/${slug} (${oldPath})`); slug += '-2'; }
    taken.add(slug);
    const status = PUBLISHED.some((p) => oldPath.startsWith(p)) ? 'published' : 'draft';
    const data = { title: String(fm.title ?? slug), summary: String(fm.description ?? '') || firstSentence(body), status, updated: '2026-12-06', level: 'intermediate' };
    fs.mkdirSync(path.join(out, subject), { recursive: true });
    fs.writeFileSync(path.join(out, subject, `${slug}.md`), matter.stringify(body, data));
    map[oldPath] = { subject, slug };
    const list = modules.get(subject) ?? modules.set(subject, []).get(subject)!;
    let m = list.find((x) => x.id === mod.id);
    if (!m) list.push((m = { ...mod, lessons: [] }));
    m.lessons.push(slug);
  };

  // Interactive prep text first: it opens dsa, lld and system-design.
  for (const sec of ['dsa', 'lld', 'hld']) {
    const dir = path.join(root, 'content/interview', sec);
    (parse(fs.readFileSync(path.join(dir, 'path.yaml'), 'utf8')) as { id: string; title: string; articles: string[] }[]).forEach((m, i) => {
      for (const slug of m.articles) {
        const { data, content } = matter(fs.readFileSync(path.join(dir, slug, 'index.md'), 'utf8'));
        place(`/interview/${sec}/${slug}`, slug, data, prepToMarkdown(content, path.join(dir, slug), slug), { id: m.id, title: m.title, rank: i });
        const dia = path.join(dir, slug, 'diagrams');
        if (fs.existsSync(dia)) {
          fs.mkdirSync(path.join(root, 'public/diagrams/prep', slug), { recursive: true });
          for (const f of fs.readdirSync(dia)) execFileSync('git', ['mv', path.join(dia, f), path.join(root, 'public/diagrams/prep', slug, f)]);
        }
      }
    });
  }

  const blogs = path.join(root, 'data/blogs');
  for (const topic of fs.readdirSync(blogs).filter((t) => fs.statSync(path.join(blogs, t)).isDirectory()))
    for (const cat of fs.readdirSync(path.join(blogs, topic)).filter((c) => fs.statSync(path.join(blogs, topic, c)).isDirectory()))
      for (const f of fs.readdirSync(path.join(blogs, topic, cat)).filter((f) => f.endsWith('.md')).sort(byNumber)) {
        const { data, content } = matter(fs.readFileSync(path.join(blogs, topic, cat, f), 'utf8'));
        place(`/blogs/${topic}/${cat}/${f.slice(0, -3)}`, f, data, content, { id: cat, title: label(cat), rank: 10 + catRank(cat) });
      }

  for (const file of ['data/blog-redirects.json', 'content/interview/redirects.json'])
    for (const r of JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')) as { source: string; destination: string }[])
      if (!map[r.source] && map[r.destination]) map[r.source] = map[r.destination];

  for (const [subject, list] of modules)
    fs.writeFileSync(path.join(out, subject, 'path.yaml'),
      stringify(list.sort((a, b) => a.rank - b.rank).map(({ id, title, lessons }) => ({ id, title, lessons }))));
  fs.writeFileSync(path.join(out, 'subjects.yaml'), stringify(SUBJECTS.map((s) => ({ ...s, status: WITH_LESSONS.has(s.id) ? 'lessons' : 'reading-list' }))));
  fs.writeFileSync(path.join(out, 'interview.yaml'), stringify([
    { id: 'language', title: 'Your language', subjects: ['go', 'javascript', 'nodejs'] },
    { id: 'dsa', title: 'DSA', subjects: ['dsa'] },
    { id: 'lld', title: 'LLD', subjects: ['lld'] },
    { id: 'system-design', title: 'System design', subjects: ['system-design'] },
    { id: 'databases', title: 'Databases', subjects: ['databases'] },
    { id: 'networking', title: 'Networking basics', subjects: ['networking'] },
    { id: 'concurrency', title: 'OS and concurrency basics', subjects: ['concurrency'] },
  ]));
  fs.writeFileSync(path.join(root, 'data/learn-url-map.json'), JSON.stringify(map, null, 1) + '\n');

  const diag = path.join(root, 'data/diagrams');
  if (fs.existsSync(diag))
    for (const d of fs.readdirSync(diag).filter((d) => !d.startsWith("."))) execFileSync('git', ['mv', path.join(diag, d), path.join(root, 'public/diagrams', d)]);
  console.log(`migrated ${Object.keys(map).length} urls into ${modules.size} subjects`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
