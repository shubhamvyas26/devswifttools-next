import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/schema-generator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/schema-generator" />
      <Tool /><ToolGuide href="/tools/schema-generator" />
    </>
  );
}
