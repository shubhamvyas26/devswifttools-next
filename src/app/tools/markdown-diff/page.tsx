// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from '../diffchecker/Tool';

export const metadata = toolPageMetadata('/tools/markdown-diff');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/markdown-diff" />
      <Tool />
      <ToolGuide href="/tools/markdown-diff" />
    </>
  );
}
