import Link from '@/components/common/Link';
import { notFound } from 'next/navigation';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import BlogMarkdownRenderer from '@/components/blog/BlogMarkdownRenderer';
import TableOfContents from '@/components/blog/TableOfContents';
import ReadMarker from '@/components/blog/ReadMarker';
import LessonCredit from '@/components/learn/LessonCredit';
import ReadToggle from '@/components/learn/ReadToggle';
import { lessonParams, loadLesson, loadSubjects, neighbors } from '@/lib/learn/load';

type Props = { params: Promise<{ subject: string; lesson: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => lessonParams();

export async function generateMetadata({ params }: Props) {
  const { subject, lesson } = await params;
  const l = loadLesson(subject, lesson);
  return l ? { title: l.title, description: l.summary } : { title: 'Not found' };
}

function headings(md: string) {
  return [...md.replace(/```[\s\S]*?```/g, '').matchAll(/^(#{2,4})\s+(.+)$/gm)].map(([, h, text]) => ({
    level: h.length, text: text.trim(), id: text.trim().toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'),
  }));
}

export default async function LessonPage({ params }: Props) {
  const { subject, lesson } = await params;
  const l = loadLesson(subject, lesson);
  const s = loadSubjects().find((x) => x.id === subject);
  if (!l || !s) notFound();
  const toc = headings(l.body);
  const hasToc = toc.filter((h) => h.level === 2).length > 2;
  const minutes = Math.max(1, Math.ceil(l.body.split(/\s+/).length / 200));
  const { prev, next } = neighbors(s, l.slug);
  return (
    <div className="dst">
      <PageFrame>
        <div className="post-head">
          <PageHead crumbs={[{ href: '/learn', label: 'Learn' }, { href: s.href, label: s.title }]} title={l.title} claim={l.summary} />
          <p className="meta-line" style={{ marginTop: 18 }}>
            <span>{minutes} min read</span>
            <span>{l.level}</span>
            <span>Updated {l.updated}</span>
            <ReadToggle path={l.href} />
          </p>
        </div>
        <div className={hasToc ? 'read' : 'read solo'} style={{ marginTop: 48 }}>
          {hasToc && <TableOfContents headings={toc} />}
          <article>
            <BlogMarkdownRenderer content={l.body} topic={subject} category="" slug={l.slug} />
            {l.source && <LessonCredit source={l.source} />}
            <ReadMarker path={l.href} />
            <nav className="pager" aria-label="More lessons">
              {prev ? <Link href={prev.href} rel="prev"><small>← Previous</small>{prev.title}</Link> : <Link href={s.href}><small>←</small>{s.title}</Link>}
              {next ? <Link href={next.href} rel="next" className="next"><small>Next →</small>{next.title}</Link> : <Link href={s.href} className="next"><small>→</small>{s.title}</Link>}
            </nav>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
