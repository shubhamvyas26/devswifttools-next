import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Clocks from '@/components/tools/Clocks';

export const metadata = toolPageMetadata('/tools/pomodoro-timer');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pomodoro-timer" />
      <Clocks kind="pomodoro" />
      <ToolGuide href="/tools/pomodoro-timer" />
    </>
  );
}
