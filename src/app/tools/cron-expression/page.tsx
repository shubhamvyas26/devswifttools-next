import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/cron-expression');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/cron-expression" />
      <Tool />
      <ToolGuide href="/tools/cron-expression" />
    </>
  );
}
