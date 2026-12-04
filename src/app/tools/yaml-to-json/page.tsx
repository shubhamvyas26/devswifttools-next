import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/yaml-to-json');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/yaml-to-json" />
      <Tool /><ToolGuide href="/tools/yaml-to-json" />
    </>
  );
}
