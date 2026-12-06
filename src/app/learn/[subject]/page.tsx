import { notFound } from 'next/navigation';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import SubjectPath from '@/components/learn/SubjectPath';
import { loadSubjects } from '@/lib/learn/load';

type Props = { params: Promise<{ subject: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => loadSubjects().map((s) => ({ subject: s.id }));

export async function generateMetadata({ params }: Props) {
  const { subject } = await params;
  const s = loadSubjects().find((x) => x.id === subject);
  return s ? { title: s.title, description: s.blurb } : { title: 'Not found' };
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
            <div className="section-h"><h2 id="deeper-h">Go deeper</h2><small>Free resources, easiest first</small></div>
            <ul className="learn-res">
              {[...s.resources].sort((a, b) => ['beginner', 'intermediate', 'advanced'].indexOf(a.level) - ['beginner', 'intermediate', 'advanced'].indexOf(b.level)).map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>
                  <span>{r.coverage}</span>
                  <small>{r.format} · {r.level}</small>
                </li>
              ))}
            </ul>
          </section>
        )}
      </PageFrame>
      <Footer />
    </div>
  );
}
