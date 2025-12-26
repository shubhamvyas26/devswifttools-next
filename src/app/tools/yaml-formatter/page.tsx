import type { Metadata } from 'next';
import { YAMLFormatter } from '@/components/formatters/YAMLFormatter';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
  generateFAQSchema,
} from '@/lib/seo/metadata';
import { YAML_FORMATTER_FAQS } from '@/lib/seo/faqs';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.yamlFormatter);

export default function YAMLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'YAML Formatter & Validator',
          description: TOOL_METADATA.yamlFormatter.description,
          url: 'https://devswifttools.com/tools/yaml-formatter',
          category: 'DeveloperApplication',
        })}
      />
      <StructuredData
        type="breadcrumb"
        data={generateFAQSchema(YAML_FORMATTER_FAQS)}
      />

      <main className="min-h-screen bg-white dark:bg-gray-950">
        {/* SEO Content (visible to search engines, visually hidden) */}
        <article className="sr-only">
          <header>
            <h1>YAML Formatter & Validator - Free Online YAML Beautifier</h1>
            <p>
              Free online YAML formatter and validator. Format, beautify, and validate
              YAML files instantly with syntax highlighting. Convert between YAML and JSON.
              Privacy-focused, all processing in your browser.
            </p>
          </header>

          <section>
            <h2>What is a YAML Formatter?</h2>
            <p>
              A YAML formatter is a tool that beautifies and validates YAML files by
              ensuring proper indentation, syntax, and structure. It helps make YAML
              configuration files more readable.
            </p>
          </section>

          <section>
            <h2>Features</h2>
            <ul>
              <li>Format and beautify YAML with customizable indentation</li>
              <li>Validate YAML syntax with detailed error messages</li>
              <li>Convert YAML to JSON and vice versa</li>
              <li>Syntax highlighting for better readability</li>
              <li>Privacy-first: All processing in your browser</li>
              <li>Free forever with no limitations</li>
            </ul>
          </section>

          <section>
            <h2>How to Use the YAML Formatter</h2>
            <ol>
              <li>Paste your YAML data into the input editor</li>
              <li>Click "Format" to beautify your YAML</li>
              <li>Click "Validate" to check for syntax errors</li>
              <li>Use "YAML → JSON" to convert to JSON format</li>
              <li>Use "JSON → YAML" to convert JSON to YAML</li>
              <li>Copy the formatted output with one click</li>
            </ol>
          </section>

          <section>
            <h2>FAQ</h2>
            {YAML_FORMATTER_FAQS.map((faq, index) => (
              <div key={index}>
                <h3>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            ))}
          </section>
        </article>

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <YAMLFormatter />
        </div>
      </main>
    </>
  );
}
