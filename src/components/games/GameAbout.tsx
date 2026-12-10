import Link from '@/components/common/Link';
import { generateFAQSchema } from '@/lib/seo/metadata';
import { GAMES, type GameInfo } from '@/lib/games/registry';

/** Under every game: how to play, controls, questions (with FAQ JSON-LD) and the other games. */
export function GameAbout({ g }: { g: GameInfo }) {
  return (
    <section className="qz-about" aria-labelledby="gm-how">
      {g.faqs && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(generateFAQSchema(g.faqs.map(([question, answer]) => ({ question, answer })))) }} />}
      <h2 id="gm-how">How to play</h2>
      {g.how.map((p) => <p key={p}>{p}</p>)}
      <p><b>Controls:</b> {g.controls}</p>
      {g.faqs && <>
        <h2>Questions</h2>
        <div className="gm-faq">
          {g.faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </>}
      <h2>More to play</h2>
      <p className="gm-more">{GAMES.filter((x) => x.slug !== g.slug).map((x) => <Link key={x.slug} href={`/games/${x.slug}`}>{x.name}</Link>)}</p>
    </section>
  );
}
