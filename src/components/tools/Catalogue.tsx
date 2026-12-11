/**
 * A tools catalogue page: one featured tool as the page's highlight (its own words and steps, and a way in),
 * a quick row of popular tools, then every tool as hairline rows. Server-rendered; links never prefetch.
 */

import Link from "@/components/common/Link";
import { SITE_TOOLS, type SiteTool } from "@/data/site-tools";
import { TOOL_GUIDES } from "@/data/tool-guides";
import { ROUTES } from "@/data/paste-routes";

export interface CatalogueGroup { id: string; label: string; href?: string; tools: SiteTool[] }

const POPULAR = ROUTES.popular.map((s) => `/tools/${s}`);

/** Editors (PDF Editor, Photo Editor…) do the most for a format, so they lead; then the most used; then the first listed. */
export function pickFeatured(tools: SiteTool[]): SiteTool {
  return tools.find((t) => / editor$/i.test(t.name)) ?? tools.find((t) => POPULAR.includes(t.href)) ?? tools[0];
}

export function pickPopular(tools: SiteTool[], skip: SiteTool, n = 6): SiteTool[] {
  const known = tools.filter((t) => t !== skip && POPULAR.includes(t.href));
  return [...known, ...tools.filter((t) => t !== skip && !known.includes(t))].slice(0, n);
}

export const toolsOf = (hrefs: string[]) => hrefs.map((h) => SITE_TOOLS.find((t) => t.href === h && !t.alias)).filter((t): t is SiteTool => !!t);

export function Catalogue({ crumb, title, blurb, count, featured, also, popular, groups, names }: {
  crumb?: React.ReactNode; title: string; blurb: string; count: number; names?: boolean;
  featured: SiteTool; also?: SiteTool[]; popular: SiteTool[]; groups: CatalogueGroup[];
}) {
  const guide = TOOL_GUIDES[featured.href];
  return (
    <div className="catalog">
      <header className="cat-head">
        {crumb}
        <h1>{title}</h1>
        <p>{blurb} <span className="cat-count">{count} tools</span>, all running in this tab.</p>
      </header>

      <section className="cat-feat" aria-labelledby="cat-feat-h">
        <div className="cat-feat-main">
          <h2 id="cat-feat-h" className="cat-sec">Featured</h2>
          <h3><Link href={featured.href}>{featured.name}</Link></h3>
          <p>{guide?.intro ?? featured.desc}</p>
          <Link className="btn btn-primary" href={featured.href}>Open {featured.name}</Link>
        </div>
        {guide?.steps?.length ? (
          <div className="cat-feat-side">
            <h4>How it works</h4>
            <ol>{guide.steps.slice(0, 4).map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
        ) : null}
        {also?.length ? (
          <div className="cat-feat-also">
            <h4>Editors</h4>
            <ul>{also.map((t) => <li key={t.href}><Link href={t.href}><b>{t.name}</b><span>{t.desc}</span></Link></li>)}</ul>
          </div>
        ) : null}
      </section>

      {popular.length > 0 && (
        <section className="cat-pop" aria-labelledby="cat-pop-h">
          <h2 id="cat-pop-h" className="cat-sec">Popular</h2>
          <ul>{popular.map((t) => <li key={t.href}><Link href={t.href}>{t.name}</Link></li>)}</ul>
        </section>
      )}

      <section className="cat-all group" aria-labelledby="cat-all-h">
        <h2 id="cat-all-h" className="cat-sec">All tools</h2>
        {groups.map((g) => (
          <div key={g.id} className="cat-group">
            {groups.length > 1 && <h3>{g.href ? <Link href={g.href}>{g.label}</Link> : g.label} <small>{g.tools.length}</small></h3>}
            <ul className={names ? "cat-names" : "sib"}>{g.tools.map((t) => <li key={t.href}><Link href={t.href} title={names ? t.desc : undefined}>{names ? t.name : <><b>{t.name}</b><span>{t.desc}</span></>}</Link></li>)}</ul>
          </div>
        ))}
      </section>
    </div>
  );
}
