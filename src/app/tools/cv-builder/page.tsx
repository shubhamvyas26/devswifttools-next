// Alias landing page: the same tool as its base, under the name people search for.
import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import ResumeBuilder from '@/components/tools/resume/ResumeBuilder';

export const metadata = toolPageMetadata('/tools/cv-builder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/cv-builder" />
      <ResumeBuilder />
      <ToolGuide href="/tools/cv-builder" />
    </>
  );
}
