import { ToolGuide } from '@/lib/seo/tool-page';
import type { Metadata } from 'next';
import { XMLFormatter } from '@/components/formatters/XMLFormatter';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.xmlFormatter);

export default function XMLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'XML Formatter & Validator',
          description: TOOL_METADATA.xmlFormatter.description,
          url: 'https://www.devswifttools.com/tools/xml-formatter',
          category: 'DeveloperApplication',
        })}
      />

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <XMLFormatter />
      <ToolGuide href="/tools/xml-formatter" />
        </div>
    </>
  );
}
