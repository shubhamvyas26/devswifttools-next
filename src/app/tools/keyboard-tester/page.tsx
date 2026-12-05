import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/keyboard-tester');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/keyboard-tester" />
      <Tool />
      <ToolGuide href="/tools/keyboard-tester" />
    </>
  );
}
