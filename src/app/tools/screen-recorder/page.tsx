import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import MediaCapture from '@/components/tools/MediaCapture';

export const metadata = toolPageMetadata('/tools/screen-recorder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/screen-recorder" />
      <MediaCapture kind="screen" />
      <ToolGuide href="/tools/screen-recorder" />
    </>
  );
}
