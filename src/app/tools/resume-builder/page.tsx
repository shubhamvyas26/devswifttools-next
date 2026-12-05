import { toolPageMetadata, ToolJsonLd, ToolGuide } from '@/lib/seo/tool-page';
import ResumeBuilder from '@/components/tools/resume/ResumeBuilder';

export const metadata = toolPageMetadata('/tools/resume-builder');

export default function Page() {
  return (
    <>
      <ToolJsonLd href="/tools/resume-builder" />
      <ResumeBuilder />
      <ToolGuide href="/tools/resume-builder" />
    </>
  );
}
