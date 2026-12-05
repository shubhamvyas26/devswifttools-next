import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Clocks from '@/components/tools/Clocks';

export const metadata = toolPageMetadata('/tools/metronome');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/metronome" />
      <Clocks kind="metronome" />
      <ToolGuide href="/tools/metronome" />
    </>
  );
}
