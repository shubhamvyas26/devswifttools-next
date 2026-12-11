import { notFound } from 'next/navigation';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import SubjectPath from '@/components/learn/SubjectPath';
import { loadSubjects } from '@/lib/learn/load';

const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;

type Props = { params: Promise<{ subject: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => loadSubjects().map((s) => ({ subject: s.id }));

export async function generateMetadata({ params }: Props) {
  const { subject } = await params;
  const s = loadSubjects().find((x) => x.id === subject);
  return s ? { title: s.title, description: s.blurb, alternates: { canonical: s.href } } : { title: 'Not found' };
}

export default async function SubjectPage({ params }: Props) {
  const { subject } = await params;
  const s = loadSubjects().find((x) => x.id === subject);
  if (!s) notFound();
  return (
    <div className="dst">
      <PageFrame>
        <PageHead crumbs={[{ href: '/learn', label: 'Learn' }]} title={s.title} claim={s.blurb} />
        <SubjectPath href={s.href} modules={s.modules} />
        {s.resources.length > 0 && (
          <section aria-labelledby="deeper-h">
            <div className="section-h"><h2 id="deeper-h">Free resources from across the internet</h2><small>Books, courses, docs and practice, easiest first</small></div>
            <div className="toc toc--compact">
              {LEVELS.map((lv) => {
                const rs = s.resources.filter((r) => r.level === lv);
                return rs.length ? (
                  <div key={lv} className="toc-row">
                    <div className="toc-head"><h3>{lv[0].toUpperCase() + lv.slice(1)}</h3><small>{rs.length} free</small></div>
                    <ul className="toc-res">
                      {rs.map((r) => (
                        <li key={r.url}>
                          <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}<span className="sr-only"> (opens in a new tab)</span></a>
                          <p><small>{r.format}</small> · {r.coverage}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })}
            </div>
          </section>
        )}
      </PageFrame>
      <Footer />
    </div>
  );
}
