import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/base64-to-image');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/base64-to-image" />
      <Tool /><ToolGuide href="/tools/base64-to-image" />
    </>
  );
}
