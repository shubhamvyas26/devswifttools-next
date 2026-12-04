import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/csv-to-json');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/csv-to-json" />
      <Tool /><ToolGuide href="/tools/csv-to-json" />
    </>
  );
}
