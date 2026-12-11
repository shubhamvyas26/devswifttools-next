/**
 * The Learn page's two ways in besides the shelves: the interview path (its stops drawn as a route that lights up in
 * order) and the quiz (a sample question answering itself). One split panel, the catalogue's featured panel style.
 */

import Link from '@/components/common/Link';
import { ChevronRight } from 'lucide-react';
import { Spotlight } from '@/components/tools/CatalogueBits';
import type { Stop } from '@/lib/learn/types';

const CATS = ['Go', 'JavaScript', 'Node.js', 'System design', 'Networking', 'Databases', 'General knowledge'];
const OPTIONS = ['5', '6', '10', 'It does not compile'];

export default function LearnShowcase({ stops }: { stops: Stop[] }) {
  return (
    <section className="lx" aria-label="Interview path and quiz">
      <Spotlight className="cat-feat" data-n={2}>
        <article className="cat-spot lx-path" style={{ '--i': 0 } as React.CSSProperties}>
          <h2><Link href="/interview">Interview path</Link></h2>
          <p>Everything interviews test, in the order to learn it. Your progress is kept in this browser.</p>
          <ol className="lx-route" style={{ '--n': stops.length } as React.CSSProperties}>
            {stops.map((s, i) => <li key={s.id} style={{ '--i': i } as React.CSSProperties}>{s.title}</li>)}
          </ol>
          <Link className="btn btn-primary" href="/interview">Start the path <ChevronRight size={16} strokeWidth={2} aria-hidden="true" /></Link>
        </article>

        <article className="cat-spot lx-quiz" style={{ '--i': 1 } as React.CSSProperties}>
          <h2><Link href="/quiz">Quiz</Link></h2>
          <p>Ten questions, easy to hard, with a hint when you need one and the why after every answer.</p>
          <div className="lx-q" aria-hidden="true">
            <span className="lx-q-meta">Go · medium</span>
            <code>fmt.Println(len(&quot;héllo&quot;))</code>
            <b>What does this print?</b>
            <ul>{OPTIONS.map((o, i) => <li key={o} data-ok={o === '6' || undefined} style={{ '--i': i } as React.CSSProperties}>{o}</li>)}</ul>
            <small>len counts bytes, and é takes two in UTF-8.</small>
          </div>
          <ul className="lx-cats" aria-label="Some quiz categories">{CATS.map((c) => <li key={c}>{c}</li>)}</ul>
          <Link className="btn btn-quiet" href="/quiz">Play a round <ChevronRight size={16} strokeWidth={2} aria-hidden="true" /></Link>
        </article>
      </Spotlight>
    </section>
  );
}
