import { ToolGuide } from '@/lib/seo/tool-page';
import type { Metadata } from 'next';
import { JSONFormatter } from '@/components/formatters/JSONFormatter';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.jsonFormatter);

export default function JSONFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'JSON Formatter & Validator',
          description: TOOL_METADATA.jsonFormatter.description,
          url: 'https://www.devswifttools.com/tools/json-formatter',
          category: 'DeveloperApplication',
        })}
      />

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <JSONFormatter />
      <ToolGuide href="/tools/json-formatter" />
        </div>
    </>
  );
}
