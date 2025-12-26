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
          url: 'https://devswifttools.com/tools/json5-formatter',
          category: 'DeveloperApplication',
        })}
      />

      {/* SEO Content (visible to search engines, visually hidden) */}
      <article className="sr-only">
        <header>
          <h1>JSON5 Formatter & Validator - Free Online JSON5 Beautifier</h1>
          <p>
            Free online JSON5 formatter and validator. Format, beautify, and convert JSON5 to JSON
            instantly with syntax highlighting. Privacy-first, client-side processing. No server uploads.
          </p>
        </header>

        <section>
          <h2>What is a JSON5 Formatter?</h2>
          <p>
            A JSON5 formatter is a tool that beautifies and formats JSON5 data to make it
            more readable. JSON5 extends JSON to include comments, trailing commas, and more
            human-friendly syntax while maintaining compatibility with JSON.
          </p>
        </section>

        <section>
          <h2>Features</h2>
          <ul>
            <li>Format and beautify JSON5 with customizable indentation</li>
            <li>Minify JSON5 to remove all whitespace</li>
            <li>Validate JSON5 syntax with detailed error messages</li>
            <li>Convert JSON5 to standard JSON</li>
            <li>Sort JSON5 keys alphabetically</li>
            <li>Syntax highlighting for better readability</li>
            <li>Privacy-first: All processing in your browser</li>
            <li>Free forever with no limitations</li>
          </ul>
        </section>

        <section>
          <h2>How to Use the JSON5 Formatter</h2>
          <ol>
            <li>Paste your JSON5 data into the input editor</li>
            <li>Click "Format" to beautify your JSON5</li>
            <li>Use "Minify" to compress JSON5 by removing whitespace</li>
            <li>Click "Validate" to check for syntax errors</li>
            <li>Use "Convert to JSON" to convert JSON5 to standard JSON</li>
            <li>Use "Sort Keys" to alphabetically order JSON5 properties</li>
            <li>Copy the formatted output with one click</li>
          </ol>
        </section>

        <section>
          <h2>What is JSON5?</h2>
          <p>
            JSON5 is an extension of JSON that makes it easier for humans to write and maintain.
            It supports comments, trailing commas, unquoted keys, single quotes, and more.
            Our formatter helps you work with JSON5 files while maintaining the ability to
            convert back to standard JSON when needed.
          </p>
        </section>
      </article>

      {/* Actual Tool Interface */}
      <div className="flex flex-col">
        <JSON5Formatter />
      </div>
    </>
  );
}
