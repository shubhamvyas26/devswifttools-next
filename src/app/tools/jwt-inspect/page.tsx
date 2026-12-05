// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from '../jwt-decoder/Tool';

export const metadata = toolPageMetadata('/tools/jwt-inspect');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/jwt-inspect" />
      <Tool />
      <ToolGuide href="/tools/jwt-inspect" />
    </>
  );
}
