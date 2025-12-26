import type { Metadata } from 'next';
import { XMLFormatter } from '@/components/formatters/XMLFormatter';
import { StructuredData } from '@/components/seo/StructuredData';
import {
  generateToolMetadata,
  TOOL_METADATA,
  generateToolSchema,
  generateFAQSchema,
} from '@/lib/seo/metadata';
import { XML_FORMATTER_FAQS } from '@/lib/seo/faqs';

export const metadata: Metadata = generateToolMetadata(TOOL_METADATA.xmlFormatter);

export default function XMLFormatterPage() {
  return (
    <>
      <StructuredData
        type="breadcrumb"
        data={generateToolSchema({
          name: 'XML Formatter & Validator',
          description: TOOL_METADATA.xmlFormatter.description,
          url: 'https://devswifttools.com/tools/xml-formatter',
          category: 'DeveloperApplication',
        })}
      />
      <StructuredData
        type="breadcrumb"
        data={generateFAQSchema(XML_FORMATTER_FAQS)}
      />

        {/* SEO Content (visible to search engines, visually hidden) */}
        <article className="sr-only">
          <header>
            <h1>XML Formatter & Validator - Free Online XML Beautifier</h1>
            <p>
              Free online XML formatter and validator. Beautify, format, and validate XML
              documents instantly with syntax highlighting. Privacy-first, client-side
              processing. No server uploads.
            </p>
          </header>

          <section>
            <h2>What is an XML Formatter?</h2>
            <p>
              An XML formatter is a tool that beautifies XML documents by adding proper
              indentation, line breaks, and structure to make the XML more readable and
              maintainable.
            </p>
          </section>

          <section>
            <h2>Features</h2>
            <ul>
              <li>Format and beautify XML with customizable indentation</li>
              <li>Minify XML to remove all unnecessary whitespace</li>
              <li>Validate XML syntax with detailed error messages</li>
              <li>Syntax highlighting for better readability</li>
              <li>Privacy-first: All processing in your browser</li>
              <li>Free forever with no limitations</li>
            </ul>
          </section>

          <section>
            <h2>How to Use the XML Formatter</h2>
            <ol>
              <li>Paste your XML document into the input editor</li>
              <li>Click "Format" to beautify your XML</li>
              <li>Use "Minify" to compress XML by removing whitespace</li>
              <li>Click "Validate" to check for syntax errors</li>
              <li>Copy the formatted output with one click</li>
            </ol>
          </section>

          <section>
            <h2>FAQ</h2>
            {XML_FORMATTER_FAQS.map((faq, index) => (
              <div key={index}>
                <h3>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            ))}
          </section>
        </article>

        {/* Actual Tool Interface */}
        <div className="flex flex-col">
          <XMLFormatter />
        </div>
    </>
  );
}
