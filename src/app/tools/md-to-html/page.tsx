import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/md-to-html');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/md-to-html" />
      <Tool /><ToolGuide href="/tools/md-to-html" />
    </>
  );
}
