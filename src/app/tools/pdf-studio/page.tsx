import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import PdfEditor from '@/components/tools/pdf/PdfEditor';

export const metadata = toolPageMetadata('/tools/pdf-studio');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/pdf-studio" />
      <PdfEditor />
      <ToolGuide href="/tools/pdf-studio" />
    </>
  );
}
