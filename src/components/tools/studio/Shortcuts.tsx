'use client';

/**
 * A studio's "Open in" list: the format's most used tools, each a real link that carries the open file along
 * (handoff keeps it in this browser's IndexedDB across the page load, so the next tool starts with it loaded).
 */

import Link from '@/components/common/Link';
import { SITE_TOOLS } from '@/data/site-tools';
import { handoff } from '@/lib/tools/handoff';

export function Shortcuts({ file, hrefs }: { file: File | null; hrefs: string[] }) {
  const tools = hrefs.map((h) => SITE_TOOLS.find((t) => t.href === h)).filter((t) => !!t);
  return (
    <nav className="studio-go" aria-label="Open this file in another tool">
      <p className="studio-go-h">{file ? <>Open <b>{file.name}</b> in</> : 'Tools for this format'}</p>
      <ul>
        {tools.map((t) => (
          <li key={t.href}>
            <Link href={t.href} onClick={async (e) => {
              // links are full page loads: keep the file in IndexedDB first, then go (modified clicks open a tab without it)
              if (!file || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              await handoff([file]);
              location.assign(t.href);
            }}>
              <b>{t.name}</b><span>{t.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
