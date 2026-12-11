import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import { gameBySlug } from '@/lib/games/registry';
import SnakeGame from '@/components/games/Snake';
import GlideGame from '@/components/games/Glide';
import BricksGame from '@/components/games/Bricks';
import MinesGame from '@/components/games/Mines';
import { GameAbout } from '@/components/games/GameAbout';

const PLAY: Record<string, () => React.ReactNode> = { snake: SnakeGame, glide: GlideGame, bricks: BricksGame, mines: MinesGame };

export const dynamicParams = false;
// Spin the Wheel has its own folder; this route serves the canvas games.
export const generateStaticParams = () => Object.keys(PLAY).map((slug) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = gameBySlug((await params).slug);
  if (!g) return {};
  return {
    title: `${g.name}: play free in your browser`,
    description: `${g.blurb} Free, no sign-up, works on your phone. Your top 10 scores stay on your device.`,
    alternates: { canonical: `https://www.devswifttools.com/arcade/${g.slug}` },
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
        <PageHead crumbs={[{ href: '/arcade', label: 'Arcade' }, { href: `/arcade/${g.slug}`, label: g.name }]} title={g.name} claim={g.blurb} />
        <Play />
        <GameAbout g={g} lobby={slug !== 'spin-the-wheel'} />
      </PageFrame>
      <Footer />
    </div>
  );
}
