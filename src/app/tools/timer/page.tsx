import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Clocks from '@/components/tools/Clocks';

export const metadata = toolPageMetadata('/tools/timer');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/timer" />
      <Clocks kind="timer" />
      <ToolGuide href="/tools/timer" />
    </>
  );
}
