import React from 'react';
import Link from 'next/link';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import { PageHead } from '@/components/common/PageHead';
import TableOfContents from '@/components/blog/TableOfContents';
import CodeTabs from '@/components/blog/CodeTabs';
import { CustomSyntaxHighlighter } from '@/components/blog/SyntaxHighliger';
import { CopyButton } from '@/components/docs/CopyButton';
import { splitBody, type Segment } from '@/lib/prep/markers.ts';
import { shownCode } from '@/lib/prep/code.ts';
import { LANGS, type Article as A, type Section } from '@/lib/prep/types.ts';
import StepPlayer from './StepPlayer';
import Quiz from './Quiz';
import DoneBar from './DoneBar';
import TryFirst, { Gate } from './TryFirst';

type Marker = Extract<Segment, { marker: string }>;
type Hast = { type: string; tagName?: string; value?: string; properties?: { id?: string }; children?: Hast[] };
const text = (n: Hast): string => n.value ?? (n.children ?? []).map(text).join('');
const svgSrc = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
// Mermaid writes width="100%", which would stretch small diagrams to the column; size them by their viewBox instead.
const svgWidth = (svg: string) => Number(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+)/.exec(svg)?.[1]) || undefined;

/** An interview article: head, contents, the body with its markers (player, code tabs, diagrams) in place, then prev/next in the stop. */
export default function Article({ section, article: a }: { section: Section; article: A }) {
  const stop = section.stops.find((s) => s.articles.includes(a.slug))!;
  const k = stop.articles.indexOf(a.slug);
  const [prev, next] = [stop.articles[k - 1], stop.articles[k + 1]].map((s) => (s ? section.articles[s] : undefined));

  // One markdown pass for the whole body, so rehype-slug numbers repeated headings (Intuition, Intuition-1…) once across approaches.
  // Each marker becomes a ```prep fence holding its index; the code override swaps it for the widget.
  const segs = splitBody(a.body);
  // Hints of a problem sit just before its first approach.
  const at = a.hints.length ? segs.findIndex((s) => 'md' in s && /^## Approach/m.test(s.md)) : -1;
  if (at >= 0) {
    const s = segs[at] as { md: string };
    const cut = s.md.search(/^## Approach/m);
    const all: Segment[] = [{ md: s.md.slice(0, cut) }, { marker: 'tryfirst', attrs: {}, line: 0 }, { md: s.md.slice(cut) }];
    const rest = all.filter((x) => !('md' in x) || x.md.trim());
    segs.splice(at, 1, ...rest);
  }
  const md = segs.map((s, i) => ('md' in s ? s.md : '```prep\n' + i + '\n```')).join('\n\n');

  const widget = (m: Marker) => {
    const ap = a.approaches[m.attrs.approach ?? ''];
    if (m.marker === 'trace' && ap?.trace)
      return <Gate label="step player"><StepPlayer code={shownCode(ap.code.py, 'py')} steps={ap.trace.steps} say={ap.trace.say} view={ap.view ?? []} /></Gate>;
    if (m.marker === 'solution' && ap)
      return <Gate label="code"><CodeTabs blocks={LANGS.map((l) => ({ language: l, code: shownCode(ap.code[l], l) }))} /></Gate>;
    const d = m.marker === 'diagram' ? a.diagrams[m.attrs.name] : undefined;
    if (d) {
      const alt = m.attrs.name.replace(/[-_]+/g, ' ');
      return (
        <span className="prep-diagram">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pd-light" src={svgSrc(d.light)} width={svgWidth(d.light)} alt={alt} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pd-dark" src={svgSrc(d.dark)} width={svgWidth(d.dark)} alt={alt} />
        </span>
      );
    }
    if (m.marker === 'tryfirst') return <TryFirst hints={a.hints} />;
    if (m.marker !== 'quiz') return null;
    const pkey = `${a.section}/${a.slug}`;
    return (
      <>
        <Quiz pkey={pkey} questions={a.quiz} />
        <DoneBar kind={a.kind} pkey={pkey} back={`/interview/${section.id}`} sectionTitle={section.title} next={next ? { title: next.title, href: next.href } : undefined} />
      </>
    );
  };

  const toc: { level: number; text: string; id: string }[] = [];
  const collect = () => (tree: Hast) => {
    for (const n of tree.children ?? []) if (n.tagName === 'h2' && n.properties?.id) toc.push({ level: 2, text: text(n), id: n.properties.id });
  };

  // Called as a function, not rendered as <Markdown>, so the contents list is filled before we render it.
  const body = Markdown({
    children: md,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [rehypeSlug, collect],
    components: {
      // The page title is the article's H1, so body H1s step down a level.
      h1: ({ node: _n, ...props }) => <h2 {...props} />,
      p: ({ node: _n, ...props }) => <div className="para" {...props} />,
      // Highlighted blocks and markers bring their own pane; plain fences keep the prose <pre>.
      pre: ({ children }) => {
        const c = React.isValidElement(children) ? (children.props as { className?: string; children?: unknown }) : null;
        const pane = c?.className === 'language-prep' || (!!c?.className?.startsWith('language-') && String(c.children).replace(/\n$/, '').length >= 30);
        return pane ? <>{children}</> : <pre>{children}</pre>;
      },
      code: ({ className, children, ...props }) => {
        const content = String(children).replace(/\n$/, '');
        if (className === 'language-prep') return widget(segs[Number(content)] as Marker);
        const language = className?.replace('language-', '') || '';
        if (!className || content.length < 30) return <code {...props}>{content}</code>;
        return (
          <span className="ex one" style={{ display: 'grid' }}>
            <span>
              <header>{language}<CopyButton text={content} /></header>
              <CustomSyntaxHighlighter language={language}>{content}</CustomSyntaxHighlighter>
            </span>
          </span>
        );
      },
      a: ({ node: _n, ...props }) => {
        const ext = props.href?.startsWith('http');
        return <a target={ext ? '_blank' : undefined} rel={ext ? 'noopener noreferrer' : undefined} {...props} />;
      },
    },
  });

  return (
    <>
      <PageHead
        crumbs={[
          { href: '/interview', label: 'Interview' },
          { href: `/interview/${section.id}`, label: section.title },
          { href: `/interview/${section.id}#${stop.id}`, label: stop.title },
        ]}
        title={a.title}
        actions={<span className="prep-pos">{k + 1} of {stop.articles.length} in this stop</span>}
      />
      {(a.difficulty || a.pattern) && (
        <p className="prep-chips">
          {a.difficulty && <span className="chip" data-d={a.difficulty}>{a.difficulty}</span>}
          {a.pattern && <span className="chip">{a.pattern}</span>}
        </p>
      )}
      <div className={toc.length ? 'read' : 'read solo'} style={{ marginTop: 48 }}>
        {toc.length > 0 && <TableOfContents headings={toc} />}
        <article>
          <div className="prose prep">{body}</div>
          {(prev || next) && (
            <nav className="pager" aria-label="In this stop">
              {prev ? <Link href={prev.href}><small>Previous</small>{prev.title}</Link> : <span />}
              {next && <Link className="next" href={next.href}><small>Next</small>{next.title}</Link>}
            </nav>
          )}
        </article>
      </div>
    </>
  );
}
