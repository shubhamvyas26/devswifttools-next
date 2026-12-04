import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/unit-converter');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/unit-converter" />
      <Tool /><ToolGuide href="/tools/unit-converter" />
    </>
  );
}
