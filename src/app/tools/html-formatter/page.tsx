import { ToolGuide } from '@/lib/seo/tool-page';
import type { Metadata } from 'next';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';
import { HTMLFormatter } from '@/components/formatters/HTMLFormatter';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.htmlFormatter);

export default function HTMLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'HTML Formatter & Beautifier',
          description: TOOL_METADATA.htmlFormatter.description,
          url: 'https://www.devswifttools.com/tools/html-formatter',
          category: 'DeveloperApplication',
        })}
      />

      {/* Actual Tool Interface */}
      <div className="flex flex-col">
        <HTMLFormatter />
      <ToolGuide href="/tools/html-formatter" />
      </div>
    </>
  );
}
