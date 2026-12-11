import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import CsvStudio from '@/components/tools/studio/CsvStudio';

export const metadata = toolPageMetadata('/tools/csv-studio');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/csv-studio" />
      <CsvStudio />
      <ToolGuide href="/tools/csv-studio" />
    </>
  );
}
