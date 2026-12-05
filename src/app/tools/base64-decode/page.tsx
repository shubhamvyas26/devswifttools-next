// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from '../base64-generator/Tool';

export const metadata = toolPageMetadata('/tools/base64-decode');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/base64-decode" />
      <Tool start="decode" title="Base64 Decoder" />
      <ToolGuide href="/tools/base64-decode" />
    </>
  );
}
