import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/regex-tester');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/regex-tester" />
      <Tool />
      <ToolGuide href="/tools/regex-tester" />
    </>
  );
}
