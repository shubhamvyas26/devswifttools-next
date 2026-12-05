// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from '../timestamp-converter/Tool';

export const metadata = toolPageMetadata('/tools/unix-timestamp');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/unix-timestamp" />
      <Tool />
      <ToolGuide href="/tools/unix-timestamp" />
    </>
  );
}
