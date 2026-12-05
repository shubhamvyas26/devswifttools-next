import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import PdfEditor from '@/components/tools/pdf/PdfEditor';

export const metadata = toolPageMetadata('/tools/pdf-editor');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pdf-editor" />
      <PdfEditor />
      <ToolGuide href="/tools/pdf-editor" />
    </>
  );
}
