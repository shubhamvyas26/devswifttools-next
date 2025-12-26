import type { Metadata } from 'next';
import { JSONFormatter } from '@/components/formatters/JSONFormatter';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
  generateFAQSchema,
} from '@/lib/seo/metadata';
import { JSON_FORMATTER_FAQS } from '@/lib/seo/faqs';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.jsonFormatter);

export default function JSONFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'JSON Formatter & Validator',
          description: TOOL_METADATA.jsonFormatter.description,
          url: 'https://devswifttools.com/tools/json-formatter',
          category: 'DeveloperApplication',
        })}
      />
      <StructuredData
        type="breadcrumb"
        data={generateFAQSchema(JSON_FORMATTER_FAQS)}
      />

      {/* SEO Content (visible to search engines, visually hidden) */}
        <article className="sr-only">
          <header>
            <h1>JSON Formatter & Validator - Free Online JSON Beautifier</h1>
            <p>
              Free online JSON formatter, beautifier, and validator. Format, prettify,
              minify, and validate JSON instantly with syntax highlighting. 100%
              client-side, privacy-first. No data leaves your browser.
            </p>
          </header>

          <section>
            <h2>What is a JSON Formatter?</h2>
            <p>
              A JSON formatter is a tool that beautifies and formats JSON data to make it
              more readable. It adds proper indentation, line breaks, and syntax
              highlighting to make JSON structure clear and easy to understand.
            </p>
          </section>

          <section>
            <h2>Features</h2>
            <ul>
              <li>Format and beautify JSON with customizable indentation</li>
              <li>Minify JSON to remove all whitespace</li>
              <li>Validate JSON syntax with detailed error messages</li>
              <li>Sort JSON keys alphabetically</li>
              <li>Syntax highlighting for better readability</li>
              <li>Privacy-first: All processing in your browser</li>
              <li>Free forever with no limitations</li>
            </ul>
          </section>

          <section>
            <h2>How to Use the JSON Formatter</h2>
            <ol>
              <li>Paste your JSON data into the input editor</li>
              <li>Click "Format" to beautify your JSON</li>
              <li>Use "Minify" to compress JSON by removing whitespace</li>
              <li>Click "Validate" to check for syntax errors</li>
              <li>Use "Sort Keys" to alphabetically order JSON properties</li>
              <li>Copy the formatted output with one click</li>
            </ol>
          </section>

          <section>
            <h2>Why Choose Our JSON Formatter?</h2>
            <p>
              Our JSON formatter combines speed, privacy, and features. With instant
              formatting, syntax highlighting, validation, minification, and client-side
              processing, it's optimized for both developers and non-technical users. Your
              data never leaves your browser, ensuring complete privacy and security.
            </p>
          </section>

          <section>
            <h2>FAQ</h2>
            {JSON_FORMATTER_FAQS.map((faq, index) => (
              <div key={index}>
                <h3>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            ))}
          </section>
        </article>

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <JSONFormatter />
        </div>
    </>
  );
}
