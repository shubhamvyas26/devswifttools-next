import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/mock-data-generator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/mock-data-generator" />
      <Tool /><ToolGuide href="/tools/mock-data-generator" />
    </>
  );
}
