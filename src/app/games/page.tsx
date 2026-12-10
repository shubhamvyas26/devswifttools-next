import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Link from '@/components/common/Link';
import { GAMES } from '@/lib/games/registry';

export const metadata: Metadata = {
  title: 'Play: Snake, Glide, Bricks, Mines and Spin the Wheel',
  description: 'Free browser games for a short break: Snake, Glide, Bricks and Mines, plus Spin the Wheel for a random pick. No sign-up, works on your phone, and your top 10 scores stay on your device.',
  alternates: { canonical: 'https://www.devswifttools.com/games' },
};

// Static on purpose: the games run in the browser and scores stay in localStorage, so a visit costs no Worker request.
export default function GamesPage() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Play" claim="Quick games for a break between builds, and a wheel for when you need a random pick. Everything runs in your browser." />
        <ul className="gm-list">
          {GAMES.map((g) => (
            <li key={g.slug}>
              <Link href={`/games/${g.slug}`}>
                <b>{g.name}</b>
                <span>{g.blurb}</span>
                <small>{g.controls}</small>
              </Link>
            </li>
          ))}
        </ul>
        <section className="qz-about" aria-labelledby="gm-about">
          <h2 id="gm-about">About Play</h2>
          <p>Every game is written for this site and runs on your device: nothing loads while you play, and nothing about you is sent anywhere.</p>
          <p>Each scored game keeps your top 10 in this browser. Clearing your browser data clears them too. Want a game added? <Link href="/feedback">Suggest one</Link>.</p>
        </section>
      </PageFrame>
      <Footer />
    </div>
  );
}
