import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/color-converter');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/color-converter" />
      <Tool />
      <ToolGuide href="/tools/color-converter" />
    </>
  );
}
