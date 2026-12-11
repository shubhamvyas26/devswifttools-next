import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import { GameAbout } from '@/components/games/GameAbout';
import { gameBySlug } from '@/lib/games/registry';
import Tool from './Tool';

const g = gameBySlug('spin-the-wheel')!;

export const metadata: Metadata = {
  title: 'Spin the Wheel: random name picker, free in your browser',
  description: 'Put names on a wheel and spin it for a fair random pick. Free, no sign-up, works on your phone, and the names never leave your browser.',
  alternates: { canonical: 'https://www.devswifttools.com/arcade/spin-the-wheel' },
};

export default function Page() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead crumbs={[{ href: '/arcade', label: 'Arcade' }, { href: '/arcade/spin-the-wheel', label: g.name }]} title={g.name} claim={g.blurb} />
        <Tool />
        <GameAbout g={g} />
      </PageFrame>
      <Footer />
    </div>
  );
}
