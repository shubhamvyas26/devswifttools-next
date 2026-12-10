import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Link from '@/components/common/Link';
import { GAMES } from '@/lib/games/registry';

export const metadata: Metadata = {
  title: 'Games: Snake, Glide, Bricks and Mines in your browser',
  description: 'Free browser games for a short break: Snake, Glide, Bricks and Mines. No sign-up, no ads, works on your phone, and your top 10 scores stay on your device.',
  alternates: { canonical: 'https://www.devswifttools.com/games' },
};

// Static on purpose: the games run in the browser and scores stay in localStorage, so a visit costs no Worker request.
export default function GamesPage() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Games" claim="A few quick games for a break between builds. They run in your browser and your top 10 scores stay on this device." />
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
          <h2 id="gm-about">About these games</h2>
          <p>Every game is written for this site and runs on your device: nothing loads while you play, and nothing about you is sent anywhere.</p>
          <p>Each game keeps your top 10 scores in this browser. Clearing your browser data clears them too. Want a game added? <Link href="/feedback">Suggest one</Link>.</p>
        </section>
      </PageFrame>
      <Footer />
    </div>
  );
}
