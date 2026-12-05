import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import MediaCapture from '@/components/tools/MediaCapture';

export const metadata = toolPageMetadata('/tools/voice-recorder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/voice-recorder" />
      <MediaCapture kind="voice" />
      <ToolGuide href="/tools/voice-recorder" />
    </>
  );
}
