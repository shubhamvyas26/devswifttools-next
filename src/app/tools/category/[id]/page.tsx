import Link from '@/components/common/Link';
import { TOOL_GROUPS, SITE_TOOLS, listed, categoryHref } from '@/data/site-tools';
import { generateToolMetadata } from '@/lib/seo/metadata';
import { Catalogue, pickFeatured, pickPopular } from '@/components/tools/Catalogue';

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
  const tools = SITE_TOOLS.filter((t) => t.groupId === g.id && !t.alias);
  const featured = pickFeatured(tools);
  return (
    <>
      <Catalogue
        crumb={<nav className="crumb" aria-label="Breadcrumb"><Link href="/tools">Tools</Link>/<b>{g.label}</b></nav>}
        title={g.label}
        blurb={g.blurb}
        count={tools.length}
        featured={featured}
        popular={pickPopular(tools, featured)}
        groups={[{ id: g.id, label: g.label, tools }]}
      />
      <nav className="cat-others" aria-label="Other categories">
        <h3>Other categories <small>{TOOL_GROUPS.length - 1}</small></h3>
        <ul className="cat-list">
          {TOOL_GROUPS.filter((x) => x.id !== g.id).map((x) => (
            <li key={x.id}><Link href={categoryHref(x.id)}><b>{x.label} <small>{listed(x).length}</small></b><span>{x.blurb}</span></Link></li>
          ))}
        </ul>
      </nav>
    </>
  );
}
