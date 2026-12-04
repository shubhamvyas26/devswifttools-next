import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import Tool from './Tool';

export const metadata = toolPageMetadata('/tools/password-generator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/password-generator" />
      <Tool /><ToolGuide href="/tools/password-generator" />
    </>
  );
}
