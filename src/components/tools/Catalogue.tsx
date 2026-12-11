/**
 * A tools catalogue page: a compact head, two or three featured tools as the page's highlight (one panel, split),
 * a row of popular tools, then every tool as a filterable list. Server-rendered; links never prefetch.
 */

import Link from "@/components/common/Link";
import { ChevronRight } from "lucide-react";
import { SITE_TOOLS, type SiteTool } from "@/data/site-tools";
import { TOOL_GUIDES } from "@/data/tool-guides";
import { ROUTES } from "@/data/paste-routes";
import { Spotlight, CatFilter } from "./CatalogueBits";
import { HeroFlow } from "@/components/home/HeroFlow";

export interface CatalogueGroup { id: string; label: string; href?: string; tools: SiteTool[] }

const POPULAR = ROUTES.popular.map((s) => `/tools/${s}`);

/** Up to n featured tools: a studio (the hub for its format) first, then an editor, then the most used, then the first listed. */
export function pickFeatured(tools: SiteTool[], n = 3): SiteTool[] {
  const order = [
    ...tools.filter((t) => / studio$/i.test(t.name)),
    ...tools.filter((t) => / editor$/i.test(t.name)),
    ...tools.filter((t) => POPULAR.includes(t.href)),
    ...tools,
  ];
  return [...new Set(order)].slice(0, n);
}

export function pickPopular(tools: SiteTool[], skip: SiteTool[], n = 8): SiteTool[] {
  const rest = tools.filter((t) => !skip.includes(t));
  const known = rest.filter((t) => POPULAR.includes(t.href));
  return [...known, ...rest.filter((t) => !known.includes(t))].slice(0, n);
}

export const toolsOf = (hrefs: string[]) => hrefs.map((h) => SITE_TOOLS.find((t) => t.href === h)).filter((t): t is SiteTool => !!t);

export function Catalogue({ crumb, title, blurb, count, featured, popular, groups }: {
  crumb?: React.ReactNode; title: string; blurb: string; count: number;
  featured: SiteTool[]; popular: SiteTool[]; groups: CatalogueGroup[];
}) {
  return (
    <div className="catalog">
      <div className="cat-hero">
      <HeroFlow target=".cat-feat" />
      <header className="cat-head">
        {crumb}
        <div className="cat-title">
          <h1>{title}</h1>
          <span className="cat-count">{count} tools</span>
        </div>
        <p>{blurb}</p>
      </header>

      <section className="cat-feat-wrap" aria-labelledby="cat-feat-h">
        <h2 id="cat-feat-h" className="cat-sec">Featured</h2>
        <Spotlight className="cat-feat" data-n={featured.length}>
          {featured.map((t, i) => {
            const g = TOOL_GUIDES[t.href];
            return (
              <article key={t.href} className="cat-spot" style={{ "--i": i } as React.CSSProperties}>
                <h3><Link href={t.href}>{t.name}</Link></h3>
                <p>{g?.intro ?? t.desc}</p>
                {i === 0 && g?.steps?.length ? <ol>{g.steps.slice(0, 3).map((s) => <li key={s}>{s}</li>)}</ol> : null}
                <Link className={`btn ${i === 0 ? "btn-primary" : "btn-quiet"}`} href={t.href} aria-label={`Open ${t.name}`}>
                  Open <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </Spotlight>
      </section>
      </div>

      {popular.length > 0 && (
        <section className="cat-pop" aria-labelledby="cat-pop-h">
          <h2 id="cat-pop-h" className="cat-sec">Popular</h2>
          <ul>{popular.map((t) => <li key={t.href}><Link href={t.href}>{t.name}</Link></li>)}</ul>
        </section>
      )}

      <section className="cat-all" aria-labelledby="cat-all-h">
        <div className="cat-all-head">
          <h2 id="cat-all-h" className="cat-sec">All tools</h2>
          <CatFilter />
        </div>
        {groups.map((g) => (
          <div key={g.id} className="cat-group">
            {groups.length > 1 && <h3>{g.href ? <Link href={g.href}>{g.label}</Link> : g.label} <small>{g.tools.length}</small></h3>}
            <ul className="cat-list">
              {g.tools.map((t) => (
                <li key={t.href} data-hay={t.hay}>
                  <Link href={t.href}><b>{t.name}</b><span>{t.desc}</span></Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="cat-none" hidden>No tool matches that.</p>
      </section>
    </div>
  );
}
