import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/webcam-test');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/webcam-test" />
      <Tool />
      <ToolGuide href="/tools/webcam-test" />
    </>
  );
}
