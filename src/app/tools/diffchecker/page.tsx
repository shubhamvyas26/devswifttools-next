import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/diffchecker');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/diffchecker" />
      <Tool /><ToolGuide href="/tools/diffchecker" />
    </>
  );
}
