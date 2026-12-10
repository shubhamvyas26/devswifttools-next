import { ToolGuide } from '@/lib/seo/tool-page';
import type { Metadata } from 'next';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';
import { SQLFormatter } from '@/components/formatters/SQLFormatter';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.sqlFormatter);

export default function SQLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'SQL Formatter & Beautifier',
          description: TOOL_METADATA.sqlFormatter.description,
          url: 'https://www.devswifttools.com/tools/sql-formatter',
          category: 'DeveloperApplication',
        })}
      />

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <SQLFormatter />
      <ToolGuide href="/tools/sql-formatter" />
        </div>
    </>
  );
}
