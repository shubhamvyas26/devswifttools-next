import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import MediaCapture from '@/components/tools/MediaCapture';

export const metadata = toolPageMetadata('/tools/webcam-recorder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/webcam-recorder" />
      <MediaCapture kind="webcam" />
      <ToolGuide href="/tools/webcam-recorder" />
    </>
  );
}
