import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/uuid-generator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/uuid-generator" />
      <Tool /><ToolGuide href="/tools/uuid-generator" />
    </>
  );
}
