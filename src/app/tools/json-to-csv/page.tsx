import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/json-to-csv');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/json-to-csv" />
      <Tool /><ToolGuide href="/tools/json-to-csv" />
    </>
  );
}
