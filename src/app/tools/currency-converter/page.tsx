import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/currency-converter');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/currency-converter" />
      <Tool />
      <ToolGuide href="/tools/currency-converter" />
    </>
  );
}
