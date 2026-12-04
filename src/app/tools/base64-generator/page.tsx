import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/base64-generator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/base64-generator" />
      <Tool /><ToolGuide href="/tools/base64-generator" />
    </>
  );
}
