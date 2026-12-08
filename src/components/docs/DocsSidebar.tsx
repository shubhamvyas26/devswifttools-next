import Link from '@/components/common/Link';
import { SECTIONS, TOOL_GROUPS, listed } from '@/data/site-tools';

/** Docs contents: the guide, then every category by section. The open category lists its tools. Server-rendered, works without JS. */
export function DocsSidebar({ current }: { current?: string }) {
  return (
    <nav className="side docs-side" aria-label="Documentation">
      <ul>
        <li><Link href="/docs#how-it-works">How it works</Link></li>
        <li><Link href="/docs#tool-page">A tool page</Link></li>
        <li><Link href="/docs#finding">Finding a tool</Link></li>
      </ul>
      {SECTIONS.map((s) => (
        <div key={s.id}>
          <h4>{s.label}</h4>
          <ul>
            {TOOL_GROUPS.filter((g) => g.section === s.id).map((g) => (
              <li key={g.id}>
                <Link href={`/docs/${g.id}`} aria-current={current === g.id ? 'page' : undefined}>{g.label}</Link>
                {current === g.id && (
                  <ul className="docs-side-tools">
                    {listed(g).map(([name, , href]) => <li key={href}><a href={`#${href.replace('/tools/', '')}`}>{name}</a></li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
