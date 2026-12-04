import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/url-encoder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/url-encoder" />
      <Tool />
      <ToolGuide href="/tools/url-encoder" />
    </>
  );
}
