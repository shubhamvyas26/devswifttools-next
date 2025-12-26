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
          url: 'https://devswifttools.com/tools/sql-formatter',
          category: 'DeveloperApplication',
        })}
      />

        {/* SEO Content (visible to search engines, visually hidden) */}
        <article className="sr-only">
          <header>
            <h1>SQL Formatter & Beautifier - Free Online SQL Prettifier</h1>
            <p>
              Free online SQL formatter and beautifier. Format, prettify, and beautify SQL queries
              instantly with syntax highlighting. Supports MySQL, PostgreSQL, SQLite, and more.
              Privacy-first, client-side processing.
            </p>
          </header>

          <section>
            <h2>What is a SQL Formatter?</h2>
            <p>
              A SQL formatter is a tool that beautifies and formats SQL queries to make them
              more readable. It adds proper indentation, line breaks, and keyword capitalization
              to make SQL structure clear and easy to understand.
            </p>
          </section>

          <section>
            <h2>Features</h2>
            <ul>
              <li>Format and beautify SQL with customizable indentation</li>
              <li>Minify SQL to remove all whitespace</li>
              <li>Support for multiple SQL dialects (MySQL, PostgreSQL, SQLite, T-SQL, PL/SQL)</li>
              <li>Validate SQL syntax</li>
              <li>Keyword capitalization</li>
              <li>Privacy-first: All processing in your browser</li>
              <li>Free forever with no limitations</li>
            </ul>
          </section>

          <section>
            <h2>How to Use the SQL Formatter</h2>
            <ol>
              <li>Paste your SQL query into the input editor</li>
              <li>Select your SQL dialect (MySQL, PostgreSQL, etc.)</li>
              <li>Click "Format" to beautify your SQL</li>
              <li>Use "Minify" to compress SQL by removing whitespace</li>
              <li>Click "Validate" to check for syntax errors</li>
              <li>Copy the formatted output with one click</li>
            </ol>
          </section>
        </article>

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <SQLFormatter />
        </div>
    </>
  );
}
