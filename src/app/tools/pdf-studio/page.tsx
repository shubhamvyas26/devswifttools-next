import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import PdfStudio from '@/components/tools/studio/PdfStudio';

export const metadata = toolPageMetadata('/tools/pdf-studio');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pdf-studio" />
      <PdfStudio />
      <ToolGuide href="/tools/pdf-studio" />
    </>
  );
}
