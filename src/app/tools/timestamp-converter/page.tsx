import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/timestamp-converter');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/timestamp-converter" />
      <Tool />
      <ToolGuide href="/tools/timestamp-converter" />
    </>
  );
}
