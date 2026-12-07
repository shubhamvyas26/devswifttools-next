import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/mermaid-editor');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/mermaid-editor" />
      <Tool />
      <ToolGuide href="/tools/mermaid-editor" />
    </>
  );
}
