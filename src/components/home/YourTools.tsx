"use client";

/**
 * Landing page band for a returning visitor: the tools they pinned, the ones they reach for most, and what
 * they opened last (with the file, for file tools). Read from this browser's own usage record; renders nothing on a first visit.
 */

import { useEffect, useState } from "react";
import Link from "@/components/common/Link";
import { pinned, recentUse, usedMost } from "@/lib/usage";
import { toolsByHref } from "@/lib/tools/shell";

type Row = { href: string; name: string; file?: string; t?: number; n?: number };

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

export function YourTools() {
  const [data, setData] = useState<{ pins: Row[]; recent: Row[]; most: Row[] } | null>(null);
  useEffect(() => {
    const name = (h: string) => toolsByHref([h], 1)[0]?.name;
    const recent = recentUse(12).filter((r) => name(r.href)).slice(0, 6).map((r) => ({ ...r, name: name(r.href)! }));
    const most = usedMost(12).filter((m) => name(m.href)).slice(0, 6).map((m) => ({ ...m, name: name(m.href)! }));
    const pins = toolsByHref(pinned(), 12);
    if (recent.length || pins.length) setData({ pins, recent, most });
  }, []);
  if (!data) return null;
  const top = data.most[0]?.n ?? 1;

  return (
    <section className="band yt" aria-labelledby="yt-title">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <h2 className="title" id="yt-title">Pick up where you left off.</h2>
            <p>Your tools, remembered in this browser only. Nothing about them leaves it.</p>
          </div>
        </div>
        <div className="yt-panel" data-one={data.most.length ? undefined : ""}>
          {data.pins.length > 0 && (
            <div className="yt-pins">
              <h3>Pinned</h3>
              <ul>{data.pins.map((p) => <li key={p.href}><Link href={p.href}>{p.name}</Link></li>)}</ul>
            </div>
          )}
          {data.recent.length > 0 && <div className="yt-col">
            <h3>Recently used</h3>
            <ol className="yt-recent">
              {data.recent.map((r, i) => (
                <li key={r.href} style={{ "--i": i } as React.CSSProperties}>
                  <Link href={r.href}>
                    <b>{r.name}</b>
                    {r.file && <code title={r.file}>{r.file}</code>}
                    <time dateTime={new Date(r.t!).toISOString()}>{ago(r.t!)}</time>
                  </Link>
                </li>
              ))}
            </ol>
          </div>}
          {data.most.length > 0 && (
            <div className="yt-col">
              <h3>Most used</h3>
              <ol className="yt-most">
                {data.most.map((m, i) => (
                  <li key={m.href} style={{ "--i": i, "--w": `${Math.max(8, (m.n! / top) * 100)}%` } as React.CSSProperties}>
                    <Link href={m.href}>
                      <b>{m.name}</b>
                      <small>{m.n} opens</small>
                      <span className="yt-bar" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
