// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from '../url-encoder/Tool';

export const metadata = toolPageMetadata('/tools/url-decoder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/url-decoder" />
      <Tool start="decode" title="URL Decoder" />
      <ToolGuide href="/tools/url-decoder" />
    </>
  );
}
