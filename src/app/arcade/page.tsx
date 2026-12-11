import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { Footer } from '@/components/common/Footer';
import Link from '@/components/common/Link';
import { GAMES } from '@/lib/games/registry';
import './arcade.css';

export const metadata: Metadata = {
  title: 'Arcade: Snake, Glide, Bricks, Mines and Spin the Wheel',
  description: 'Free browser games for a short break: Snake, Glide, Bricks and Mines, plus Spin the Wheel for a random pick. No sign-up, works on your phone, and your top 10 scores stay on your device.',
  alternates: { canonical: 'https://www.devswifttools.com/arcade' },
};

// How each game is played, in a few words, for the select screen.
const KEYS: Record<string, string> = { snake: 'arrows · swipe', glide: 'space · tap', bricks: 'mouse · arrows', mines: 'click · flag', 'spin-the-wheel': 'type · spin' };

// Each cabinet's colour, from the site's own tokens.
const INK: Record<string, string> = { snake: 'var(--ok)', glide: 'var(--ar-sky)', bricks: 'var(--acc)', mines: 'var(--warn)', 'spin-the-wheel': 'var(--err)' };

/** Attract-mode art for each cabinet: CSS and SVG only, so the page stays static and costs no JS. */
function Attract({ slug }: { slug: string }) {
  if (slug === 'snake') return (
    <svg viewBox="0 0 240 140" className="ar-snake">
      <rect x="178" y="28" width="12" height="12" className="ar-food" />
      <path d="M30 34 H184 V104 H56 V64 H140" pathLength="400" />
    </svg>
  );
  if (slug === 'glide') return (
    <svg viewBox="0 0 240 140" className="ar-glide">
      <g className="ar-cols">
        {[0, 120, 240].map((x) => (
          <g key={x}><rect x={x + 90} y="0" width="22" height="44" /><rect x={x + 90} y="92" width="22" height="48" /></g>
        ))}
      </g>
      <g className="ar-bird"><circle cx="56" cy="70" r="9" /><circle cx="59" cy="67" r="2.4" className="ar-eye" /></g>
    </svg>
  );
  if (slug === 'bricks') return (
    <div className="ar-bricks">
      <div className="ar-wall">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--d': `${((i * 7) % 24) * 0.16}s` } as CSSProperties} />)}</div>
      <div className="ar-bx"><div className="ar-by"><b /></div></div>
      <div className="ar-bx ar-pad"><b /></div>
    </div>
  );
  if (slug === 'mines') {
    const cells = ['1', '', '', '1', 'F', '1', '2', '1', '', '1', '1', '1', 'F', '1', '', '', '', '', '1', '1', '', '1', '1', '1'];
    return (
      <div className="ar-mines">
        {cells.map((c, i) => <i key={i} className={c === 'F' ? 'ar-flag' : undefined} style={{ '--d': `${i * 0.09}s` } as CSSProperties}>{c === 'F' ? '' : c}</i>)}
      </div>
    );
  }
  return (
    <div className="ar-wheel"><span className="ar-disc" /><span className="ar-pin" /></div>
  );
}

// Static on purpose: the games run in the browser and scores stay in localStorage, so a visit costs no Worker request.
export default function GamesPage() {
  const names = GAMES.map((g) => g.name.toUpperCase());
  return (
    <div className="dst">
      <div className="ar">
        {/* Previous centred hero, kept while the split one settles:
        <section className="hero ar-hero" aria-labelledby="ar-h">
          <svg className="ar-trail" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" aria-hidden>
            <path d="M-40 420 H260 V120 H520 V300 H760 V80 H1000 V360 H1260" pathLength="1000" />
            <rect x="992" y="352" width="16" height="16" />
          </svg>
          <div className="wrap hero-head">
            <p className="ar-eyebrow"><i aria-hidden /> Free play · {String(GAMES.length).padStart(2, '0')} cabinets</p>
            <h1 id="ar-h">The arcade: <em>quick games</em> for a break between builds</h1>
            <p className="hero-sub">Snake, Glide, Bricks, Mines and a wheel for random picks. No sign-up, nothing to install, and your top 10 stays on this device.</p>
            <div className="cta">
              <Link className="btn btn-primary" href="/arcade/bricks">Play Bricks</Link>
              <a className="btn btn-quiet" href="#ar-games">See all games</a>
            </div>
          </div>
        </section>
        */}
        <section className="ar-hero2" aria-labelledby="ar-h">
          <svg className="ar-trail" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" aria-hidden>
            <path d="M-40 420 H260 V120 H520 V300 H760 V80 H1000 V360 H1260" pathLength="1000" />
            <rect x="992" y="352" width="16" height="16" />
          </svg>
          <div className="ar-hero2-in">
            <div className="ar-hero2-copy">
              <h1 id="ar-h">Five quick games. <em>No coin needed.</em></h1>
              <p className="hero-sub">For the minutes between builds. Everything runs on this device, starts at once, and keeps your top 10 here.</p>
              {/* a game-select screen: the row lit up is the game playing on the cabinet beside it */}
              <nav className="ar-select" aria-label="Pick a game" style={{ '--n': GAMES.length } as CSSProperties}>
                <p className="ar-select-h" aria-hidden>Select game</p>
                <ol>
                  {GAMES.map((g, i) => (
                    <li key={g.slug} style={{ '--c': INK[g.slug] ?? 'var(--acc)', '--k': i } as CSSProperties}>
                      <Link href={`/arcade/${g.slug}`}>
                        <span className="ar-cur" aria-hidden />
                        <span className="ar-sel-no" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                        <b>{g.name}</b>
                        <small>{KEYS[g.slug]}</small>
                      </Link>
                    </li>
                  ))}
                </ol>
              </nav>
              <p className="ar-hero2-meta">Keyboard, mouse or touch · no sign-up · nothing sent anywhere</p>
            </div>
            {/* attract mode: a cabinet screen flipping through every game's demo, CSS only */}
            <div className="ar-tv" aria-hidden style={{ '--n': GAMES.length } as CSSProperties}>
              <div className="ar-tv-screen">
                {GAMES.map((g, i) => (
                  <div key={g.slug} className="ar-screen ar-ch" style={{ '--c': INK[g.slug] ?? 'var(--acc)', '--k': i } as CSSProperties}>
                    <Attract slug={g.slug} />
                    <span className="ar-ch-tag">CH {String(i + 1).padStart(2, '0')} · {g.name.toUpperCase()}</span>
                  </div>
                ))}
                <span className="ar-static" />
              </div>
              <div className="ar-tv-hud"><span>1UP 004210</span><span>HI 012450</span><span className="ar-insert">INSERT COIN</span></div>
            </div>
          </div>
        </section>

        <div className="ar-ticker" aria-hidden>
          <div>{[...names, ...names, ...names, ...names].map((n, i) => <span key={i}>{n}<em>◆</em></span>)}</div>
        </div>

        <section id="ar-games" className="wrap ar-cat" aria-labelledby="ar-cat-h">
          <header className="ar-cat-head">
            <h2 id="ar-cat-h">Pick a cabinet</h2>
            <p>Every cabinet is free play. Scored games keep your top 10 in this browser.</p>
          </header>
          <ol className="ar-grid">
            {GAMES.map((g, i) => (
              <li key={g.slug} style={{ '--c': INK[g.slug] ?? 'var(--acc)' } as CSSProperties}>
                <Link className="ar-cab" href={`/arcade/${g.slug}`}>
                  <span className="ar-marquee"><span className="ar-no">{String(i + 1).padStart(2, '0')}</span><b>{g.name}</b></span>
                  <span className="ar-screen" aria-hidden><Attract slug={g.slug} /></span>
                  <span className="ar-blurb">{g.blurb}</span>
                  <small>{g.controls}</small>
                  <span className="ar-coin">Play {g.name} <span aria-hidden>→</span></span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap ar-rules" aria-labelledby="ar-rules-h">
          <h2 id="ar-rules-h">House rules</h2>
          <ol>
            <li><b>01</b><span>Every game is written for this site and runs on your device. Nothing loads while you play, and nothing about you is sent anywhere.</span></li>
            <li><b>02</b><span>Each scored game keeps your top 10 in this browser. Clearing your browser data clears them too.</span></li>
            <li><b>03</b><span>Want another game here? <Link href="/feedback">Suggest one</Link>.</span></li>
          </ol>
        </section>
      </div>
      <Footer />
    </div>
  );
}
