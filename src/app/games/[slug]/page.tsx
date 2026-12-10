import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Link from '@/components/common/Link';
import { GAMES, gameBySlug } from '@/lib/games/registry';
import SnakeGame from '@/components/games/Snake';
import GlideGame from '@/components/games/Glide';
import BricksGame from '@/components/games/Bricks';
import MinesGame from '@/components/games/Mines';

const PLAY: Record<string, () => React.ReactNode> = { snake: SnakeGame, glide: GlideGame, bricks: BricksGame, mines: MinesGame };

export const dynamicParams = false;
export const generateStaticParams = () => GAMES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = gameBySlug((await params).slug);
  if (!g) return {};
  return {
    title: `${g.name}: play free in your browser`,
    description: `${g.blurb} Free, no sign-up, works on your phone. Your top 10 scores stay on your device.`,
    alternates: { canonical: `https://www.devswifttools.com/games/${g.slug}` },
  };
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = gameBySlug(slug);
  const Play = PLAY[slug];
  if (!g || !Play) notFound();
  return (
    <div className="dst">
      <PageFrame>
        <PageHead crumbs={[{ href: '/games', label: 'Games' }, { href: `/games/${g.slug}`, label: g.name }]} title={g.name} claim={g.blurb} />
        <Play />
        <section className="qz-about" aria-labelledby="gm-how">
          <h2 id="gm-how">How to play</h2>
          {g.how.map((p) => <p key={p}>{p}</p>)}
          <p><b>Controls:</b> {g.controls}</p>
          <h2>More games</h2>
          <p className="gm-more">{GAMES.filter((x) => x.slug !== g.slug).map((x) => <Link key={x.slug} href={`/games/${x.slug}`}>{x.name}</Link>)}</p>
        </section>
      </PageFrame>
      <Footer />
    </div>
  );
}
