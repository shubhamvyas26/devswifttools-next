import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import { MODULE_OF } from '@/lib/tools/registry';
import ToolClient from './Tool';

// Every registry tool is pre-rendered at build time; any other slug is a 404. Hand-built tools have their own folders, which win over this route.
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(MODULE_OF).map((slug) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return toolPageMetadata(`/tools/${slug}`);
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const href = `/tools/${slug}`;
  return (
    <>
      <ToolJsonLd href={href} />
      <ToolClient slug={slug} mod={MODULE_OF[slug]} />
      <ToolGuide href={href} />
    </>
  );
}
