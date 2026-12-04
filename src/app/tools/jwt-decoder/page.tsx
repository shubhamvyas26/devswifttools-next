import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/jwt-decoder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/jwt-decoder" />
      <Tool />
      <ToolGuide href="/tools/jwt-decoder" />
    </>
  );
}
