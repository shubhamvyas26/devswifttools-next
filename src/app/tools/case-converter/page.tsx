import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/case-converter');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/case-converter" />
      <Tool />
      <ToolGuide href="/tools/case-converter" />
    </>
  );
}
