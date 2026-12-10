import { ToolGuide } from '@/lib/seo/tool-page';
import type { Metadata } from 'next';
import { YAMLFormatter } from '@/components/formatters/YAMLFormatter';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.yamlFormatter);

export default function YAMLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'YAML Formatter & Validator',
          description: TOOL_METADATA.yamlFormatter.description,
          url: 'https://www.devswifttools.com/tools/yaml-formatter',
          category: 'DeveloperApplication',
        })}
      />

      <main className="min-h-screen ">

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <YAMLFormatter />
      <ToolGuide href="/tools/yaml-formatter" />
        </div>
      </main>
    </>
  );
}
