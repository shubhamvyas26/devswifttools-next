import type { Metadata } from 'next';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
} from '@/lib/seo/metadata';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.htmlFormatter);

export default function HTMLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'HTML Formatter & Beautifier',
          description: TOOL_METADATA.htmlFormatter.description,
          url: 'https://devswifttools.com/tools/html-formatter',
          category: 'DeveloperApplication',
        })}
      />

      {/* SEO Content (visible to search engines, visually hidden) */}
      <article className="sr-only">
        <header>
          <h1>HTML Formatter & Beautifier - Free Online HTML Prettifier</h1>
          <p>
            Free online HTML formatter and beautifier. Format, prettify, minify, and validate HTML code
            instantly with syntax highlighting. Privacy-first, all processing in your browser.
          </p>
        </header>

        <section>
          <h2>What is an HTML Formatter?</h2>
          <p>
            An HTML formatter is a tool that beautifies and formats HTML code to make it
            more readable. It adds proper indentation, line breaks, and structure
            to make HTML easy to understand and maintain.
          </p>
        </section>

        <section>
          <h2>Features</h2>
          <ul>
            <li>Format and beautify HTML with customizable indentation</li>
            <li>Minify HTML to remove all whitespace</li>
            <li>Validate HTML syntax with detailed error messages</li>
            <li>Syntax highlighting for better readability</li>
            <li>Privacy-first: All processing in your browser</li>
            <li>Free forever with no limitations</li>
          </ul>
        </section>

        <section>
          <h2>How to Use the HTML Formatter</h2>
          <ol>
            <li>Paste your HTML code into the input editor</li>
            <li>Click "Format" to beautify your HTML</li>
            <li>Use "Minify" to compress HTML by removing whitespace</li>
            <li>Click "Validate" to check for syntax errors</li>
            <li>Copy the formatted output with one click</li>
          </ol>
        </section>

        <section>
          <h2>Why Choose Our HTML Formatter?</h2>
          <p>
            Our HTML formatter combines speed, privacy, and features. With instant
            formatting, syntax highlighting, validation, minification, and client-side
            processing, it's optimized for web developers. Your code never
            leaves your browser, ensuring complete privacy and security.
          </p>
        </section>
      </article>

      {/* Actual Tool Interface */}
      <div className="flex flex-col">
        <div className="p-8">
          <h1 className="text-2xl font-bold">HTML Formatter</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            HTML Formatter component coming soon...
          </p>
        </div>
      </div>
    </>
  );
}
