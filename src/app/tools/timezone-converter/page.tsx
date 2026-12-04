import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/timezone-converter');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/timezone-converter" />
      <Tool />
      <ToolGuide href="/tools/timezone-converter" />
    </>
  );
}
