import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/hash-generator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/hash-generator" />
      <Tool /><ToolGuide href="/tools/hash-generator" />
    </>
  );
}
