import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/dns-lookup');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/dns-lookup" />
      <Tool />
      <ToolGuide href="/tools/dns-lookup" />
    </>
  );
}
