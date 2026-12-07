import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/typing-test');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/typing-test" />
      <Tool />
      <ToolGuide href="/tools/typing-test" />
    </>
  );
}
