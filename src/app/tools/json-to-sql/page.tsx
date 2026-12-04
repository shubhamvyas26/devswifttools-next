import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/json-to-sql');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/json-to-sql" />
      <Tool /><ToolGuide href="/tools/json-to-sql" />
    </>
  );
}
