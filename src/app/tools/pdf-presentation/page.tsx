import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import PdfViewer from '@/components/tools/pdf/PdfViewer';

export const metadata = toolPageMetadata('/tools/pdf-presentation');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pdf-presentation" />
      <PdfViewer present />
      <ToolGuide href="/tools/pdf-presentation" />
    </>
  );
}
