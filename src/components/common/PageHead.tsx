/**
 * PageHead: the title band shared by reading and community pages
 * (breadcrumb, 52px title, one-line claim, quiet actions on the right).
 * Same grammar as ToolHeader, without the tool-only parts.
 */

import Link from '@/components/common/Link';

interface PageHeadProps {
  crumbs?: { href: string; label: string }[];
  title: string;
  claim?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHead({ crumbs, title, claim, actions }: PageHeadProps) {
  return (
    <div className="page-head">
      <div>
        {crumbs && crumbs.length > 0 && (
          <nav className="crumb" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.href} style={{ display: "contents" }}>
                {i > 0 && <span aria-hidden="true">/</span>}
                <Link href={c.href} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                  {i === crumbs.length - 1 ? <b>{c.label}</b> : c.label}
                </Link>
              </span>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {claim && <p className="claim">{claim}</p>}
      </div>
      {actions && <div className="cta">{actions}</div>}
    </div>
  );
}

/** The frame every reading page shares: the landing ground and glow, the wrap, room above the footer. */
export function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="tool-page" style={{ paddingBottom: 104 }}>
      <div className="wrap">{children}</div>
    </div>
  );
}
