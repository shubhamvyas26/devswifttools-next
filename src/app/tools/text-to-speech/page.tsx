import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/text-to-speech');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/text-to-speech" />
      <Tool />
      <ToolGuide href="/tools/text-to-speech" />
    </>
  );
}
