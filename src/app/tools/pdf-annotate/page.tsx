import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import PdfEditor from '@/components/tools/pdf/PdfEditor';

export const metadata = toolPageMetadata('/tools/pdf-annotate');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pdf-annotate" />
      <PdfEditor start="highlight" />
      <ToolGuide href="/tools/pdf-annotate" />
    </>
  );
}
