import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/mic-test');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/mic-test" />
      <Tool />
      <ToolGuide href="/tools/mic-test" />
    </>
  );
}
