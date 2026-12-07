import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/spin-the-wheel');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/spin-the-wheel" />
      <Tool />
      <ToolGuide href="/tools/spin-the-wheel" />
    </>
  );
}
