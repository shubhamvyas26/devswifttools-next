import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import PdfViewer from '@/components/tools/pdf/PdfViewer';

export const metadata = toolPageMetadata('/tools/pdf-viewer');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pdf-viewer" />
      <PdfViewer />
      <ToolGuide href="/tools/pdf-viewer" />
    </>
  );
}
