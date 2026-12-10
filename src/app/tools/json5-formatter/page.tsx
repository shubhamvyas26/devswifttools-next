import { ToolGuide } from '@/lib/seo/tool-page';
import type { Metadata } from 'next';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';
import { JSON5Formatter } from '@/components/formatters/Json5Formatter';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.json5Formatter);

export default function JSON5FormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'JSON5 Formatter & Validator',
          description: TOOL_METADATA.json5Formatter.description,
          url: 'https://www.devswifttools.com/tools/json5-formatter',
          category: 'DeveloperApplication',
        })}
      />

      {/* Actual Tool Interface */}
      <div className="flex flex-col">
        <JSON5Formatter />
      <ToolGuide href="/tools/json5-formatter" />
      </div>
    </>
  );
}
