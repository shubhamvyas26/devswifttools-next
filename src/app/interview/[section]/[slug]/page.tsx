import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Article from '@/components/prep/Article';
import { getPrep } from '@/lib/prep/load.ts';

type Props = { params: Promise<{ section: string; slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getPrep().sections.flatMap((s) => Object.keys(s.articles).map((slug) => ({ section: s.id, slug })));
}

const find = async (params: Props['params']) => {
  const { section, slug } = await params;
  const s = getPrep().sections.find((x) => x.id === section);
  const a = s?.articles[slug];
  return s && a ? { s, a } : undefined;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const hit = await find(params);
  if (!hit) return {};
  return {
    title: hit.a.title,
    description: hit.a.description,
    alternates: { canonical: `https://devswifttools.com/interview/${hit.s.id}/${hit.a.slug}` },
  };
}

export default async function InterviewArticlePage({ params }: Props) {
  const hit = await find(params);
  if (!hit) notFound();
  return (
    <div className="dst">
      <PageFrame>
        <Article section={hit.s} article={hit.a} />
      </PageFrame>
      <Footer />
    </div>
  );
}
