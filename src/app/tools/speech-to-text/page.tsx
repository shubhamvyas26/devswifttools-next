import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/speech-to-text');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/speech-to-text" />
      <Tool />
      <ToolGuide href="/tools/speech-to-text" />
    </>
  );
}
