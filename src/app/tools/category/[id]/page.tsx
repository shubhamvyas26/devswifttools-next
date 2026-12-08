import Link from '@/components/common/Link';
import { TOOL_GROUPS, listed, categoryHref } from '@/data/site-tools';
import { generateToolMetadata } from '@/lib/seo/metadata';

// One page per catalogue group, so the home page can show a few tools per group and link here for the rest.
export const dynamicParams = false;
export const generateStaticParams = () => TOOL_GROUPS.map(({ id }) => ({ id }));

type Props = { params: Promise<{ id: string }> };
const group = (id: string) => TOOL_GROUPS.find((g) => g.id === id)!;

export async function generateMetadata({ params }: Props) {
  const g = group((await params).id);
  const meta = generateToolMetadata({
    title: `${g.label} Tools: Free, Online, Private`,
    description: `${g.blurb} ${listed(g).length} free ${g.label.toLowerCase()} tools that run in your browser, so nothing you paste is uploaded.`,
    keywords: g.tools.map(([name]) => name.toLowerCase()),
    path: categoryHref(g.id),
  });
  return { ...meta, title: { absolute: meta.title as string } };
}

export default async function CategoryPage({ params }: Props) {
  const g = group((await params).id);
  const tools = listed(g);
  return (
    <>
      <div className="tool-head">
        <div>
          <nav className="crumb" aria-label="Breadcrumb"><Link href="/#tools">Tools</Link>/<b>{g.label}</b></nav>
          <h1>{g.label}</h1>
          <p className="claim">{g.blurb} {tools.length} tools. <b>All of them run in this tab.</b></p>
        </div>
      </div>
      <div className="group cat-page">
        <ul>{tools.map(([name, desc, href]) => (
          <li key={href}><Link href={href}><b>{name}</b><span>{desc}</span></Link></li>
        ))}</ul>
      </div>
      <nav className="tool-notes group" aria-label="Other categories">
        <h3>Other categories <small>{TOOL_GROUPS.length - 1}</small></h3>
        <ul className="sib">
          {TOOL_GROUPS.filter((x) => x.id !== g.id).map((x) => (
            <li key={x.id}><Link href={categoryHref(x.id)}><b>{x.label}</b><span>{listed(x).length} tools · {x.blurb}</span></Link></li>
          ))}
        </ul>
      </nav>
    </>
  );
}
