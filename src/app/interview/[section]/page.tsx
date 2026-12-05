import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Path from '@/components/prep/Path';
import SectionCatalogue from '@/components/prep/SectionCatalogue';
import { getPrep } from '@/lib/prep/load.ts';

type Props = { params: Promise<{ section: string }> };

export const dynamicParams = false;

const withArticles = () => getPrep().sections.filter((s) => Object.keys(s.articles).length > 0);

export function generateStaticParams() {
  return withArticles().map((s) => ({ section: s.id }));
}

const find = async (params: Props['params']) => {
  const { section } = await params;
  return withArticles().find((s) => s.id === section);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await find(params);
  if (!s) return {};
  return { title: `${s.title} interview prep`, description: s.blurb, alternates: { canonical: `https://devswifttools.com/interview/${s.id}` } };
}

export default async function InterviewSectionPage({ params }: Props) {
  const s = await find(params);
  if (!s) notFound();
  // Only what the path and catalogue show goes to the client, never article bodies.
  const stops = s.stops.map((st) => ({
    id: st.id,
    title: st.title,
    articles: st.articles.map((slug) => s.articles[slug]).filter(Boolean).map((a) => ({ slug: a.slug, href: a.href, title: a.title, description: a.description, difficulty: a.difficulty })),
  }));
  return (
    <div className="dst">
      <PageFrame>
        <PageHead crumbs={[{ href: '/interview', label: 'Interview' }, { href: `/interview/${s.id}`, label: s.title }]} title={s.title} claim={s.blurb} />
        <Path section={s.id} stops={stops.map(({ id, title, articles }) => ({ id, title, articles: articles.map(({ slug, title }) => ({ slug, title })) }))} />
        <SectionCatalogue section={s.id} stops={stops} filter={s.id === 'dsa'} />
      </PageFrame>
      <Footer />
    </div>
  );
}
