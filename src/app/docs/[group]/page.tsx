import type { Metadata } from 'next';
import Link from '@/components/common/Link';
import { notFound } from 'next/navigation';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { ToolExtras } from '@/components/docs/ToolExtras';
import { Footer } from '@/components/common/Footer';
import { ArrowRight } from '@/components/common/SiteIcons';
import { TOOL_GROUPS, SECTIONS, listed, categoryHref } from '@/data/site-tools';
import { TOOL_GUIDES, LOCAL } from '@/data/tool-guides';
import { getToolByRoute } from '@/data/tools.registry';

// One static page per category; the guides are the same data the tool pages show under the panel.
export const dynamicParams = false;
export const generateStaticParams = () => TOOL_GROUPS.map((g) => ({ group: g.id }));

type Props = { params: Promise<{ group: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { group } = await params;
  const g = TOOL_GROUPS.find((x) => x.id === group);
  if (!g) return {};
  return {
    title: `${g.label}: docs`,
    description: `How to use every ${g.label.toLowerCase()} tool on DevSwiftTools: steps, uses and common questions. ${g.blurb}`,
    alternates: { canonical: `https://www.devswifttools.com/docs/${g.id}` },
    // the same guides are on each tool page; let those rank, and keep these for reading
    robots: { index: false, follow: true },
  };
}

export default async function DocsGroupPage({ params }: Props) {
  const { group } = await params;
  const i = TOOL_GROUPS.findIndex((x) => x.id === group);
  if (i < 0) notFound();
  const g = TOOL_GROUPS[i];
  const section = SECTIONS.find((s) => s.id === g.section)!;
  const [prev, next] = [TOOL_GROUPS[i - 1], TOOL_GROUPS[i + 1]];
  const tools = listed(g);

  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          crumbs={[{ href: '/docs', label: 'Docs' }, { href: '/docs#tools', label: section.label }]}
          title={g.label}
          claim={<>{g.blurb} <b>{tools.length} tools, each explained below.</b></>}
          actions={<Link className="btn btn-quiet" href={categoryHref(g.id)}>Open the category</Link>}
        />
        <div className="read">
          <DocsSidebar current={g.id} />
          <article className="prose docs">
            {tools.map(([name, desc, href]) => {
              const slug = href.replace('/tools/', '');
              const guide = TOOL_GUIDES[href];
              const extra = getToolByRoute(href);
              const faqs = guide && !guide.faqs.some((f) => /private|server|upload/i.test(f.q)) ? [...guide.faqs, { q: 'Is my data private?', a: LOCAL }] : guide?.faqs ?? [];
              return (
                <section className="doc-tool" id={slug} key={href} aria-labelledby={`${slug}-h`}>
                  <header className="doc-tool-h">
                    <h2 id={`${slug}-h`}>{name}</h2>
                    <Link className="btn btn-quiet" href={href}>Open<span className="sr-only"> {name}</span> <ArrowRight /></Link>
                  </header>
                  <p className="lede">{guide?.intro ?? desc}</p>
                  {guide && <>
                    <h3>How to use it</h3>
                    <ol>{guide.steps.map((x) => <li key={x}>{x}</li>)}</ol>
                    <h3>Good for</h3>
                    <ul>{guide.goodFor.map((x) => <li key={x}>{x}</li>)}</ul>
                  </>}
                  {extra && <ToolExtras tool={extra} />}
                  {faqs.length > 0 && <>
                    <h3>Questions</h3>
                    <div className="faq">{faqs.map((f) => <details key={f.q}><summary><h4>{f.q}</h4></summary><p>{f.a}</p></details>)}</div>
                  </>}
                </section>
              );
            })}
            <nav className="doc-pager" aria-label="More docs">
              {prev ? <Link href={`/docs/${prev.id}`}><small>Previous</small>{prev.label}</Link> : <span />}
              {next ? <Link href={`/docs/${next.id}`}><small>Next</small>{next.label}</Link> : <Link href="/docs"><small>Back to</small>Docs</Link>}
            </nav>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
