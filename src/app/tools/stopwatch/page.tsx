import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Clocks from '@/components/tools/Clocks';

export const metadata = toolPageMetadata('/tools/stopwatch');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/stopwatch" />
      <Clocks kind="stopwatch" />
      <ToolGuide href="/tools/stopwatch" />
    </>
  );
}
