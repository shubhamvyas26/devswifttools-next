// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import { XMLFormatter } from '@/components/formatters/XMLFormatter';

export const metadata = toolPageMetadata('/tools/xml-validator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/xml-validator" />
      <XMLFormatter />
      <ToolGuide href="/tools/xml-validator" />
    </>
  );
}
