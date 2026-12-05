import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import MediaCapture from '@/components/tools/MediaCapture';

export const metadata = toolPageMetadata('/tools/webcam-photo');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/webcam-photo" />
      <MediaCapture kind="photo" />
      <ToolGuide href="/tools/webcam-photo" />
    </>
  );
}
