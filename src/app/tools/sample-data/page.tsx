import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/sample-data');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/sample-data" />
      <Tool /><ToolGuide href="/tools/sample-data" />
    </>
  );
}
