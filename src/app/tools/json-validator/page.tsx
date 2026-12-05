// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import { JSONFormatter } from '@/components/formatters/JSONFormatter';

export const metadata = toolPageMetadata('/tools/json-validator');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/json-validator" />
      <JSONFormatter />
      <ToolGuide href="/tools/json-validator" />
    </>
  );
}
