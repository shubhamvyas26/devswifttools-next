/**
 * FAQ Content for SEO
 *
 * Each tool has FAQs for FAQ schema (rich snippets)
 */

import { FAQItem } from './metadata';

export const JSON_FORMATTER_FAQS: FAQItem[] = [
  {
    question: 'What is a JSON formatter?',
    answer:
      'A JSON formatter is a tool that beautifies and formats JSON data to make it more readable. It adds proper indentation, line breaks, and syntax highlighting to make JSON structure clear and easy to understand.',
  },
  {
    question: 'Is this JSON formatter free?',
    answer:
      'Yes, DevSwiftTools JSON formatter is 100% free with no limitations. You can format unlimited JSON data without registration or payment.',
  },
  {
    question: 'Is my JSON data safe when using this formatter?',
    answer:
      'Absolutely. All JSON formatting happens in your browser using client-side JavaScript. Your data never leaves your device and is not sent to any server. This ensures complete privacy and security.',
  },
  {
    question: 'Can I minify JSON as well as beautify it?',
    answer:
      'Yes, our JSON formatter supports both beautifying (adding formatting) and minifying (removing whitespace) JSON data. Use the minify option to compress JSON for production use.',
  },
  {
    question: 'Does the JSON formatter validate JSON syntax?',
    answer:
      'Yes, the formatter includes a JSON validator that checks for syntax errors. If your JSON has errors, you\'ll see clear error messages indicating what needs to be fixed.',
  },
  {
    question: 'What makes this the best JSON formatter online?',
    answer:
      'Our JSON formatter combines speed, privacy, and features: instant formatting, syntax highlighting, validation, minification, client-side processing, and a clean interface. It\'s optimized for both developers and non-technical users.',
  },
];

export const XML_FORMATTER_FAQS: FAQItem[] = [
  {
    question: 'What is an XML formatter?',
    answer:
      'An XML formatter is a tool that beautifies XML documents by adding proper indentation, line breaks, and structure to make the XML more readable and maintainable.',
  },
  {
    question: 'Is this XML formatter free to use?',
    answer:
      'Yes, our XML formatter is completely free with no restrictions on file size or usage. No registration required.',
  },
  {
    question: 'Does the XML formatter validate my XML?',
    answer:
      'Yes, the formatter includes XML validation that checks for syntax errors, malformed tags, and structural issues. You\'ll receive clear error messages if problems are detected.',
  },
  {
    question: 'Is my XML data private and secure?',
    answer:
      'Yes, all XML processing happens locally in your browser. Your XML data is never uploaded to any server, ensuring complete privacy and security.',
  },
];

export const YAML_FORMATTER_FAQS: FAQItem[] = [
  {
    question: 'What is a YAML formatter?',
    answer:
      'A YAML formatter is a tool that beautifies and validates YAML files by ensuring proper indentation, syntax, and structure. It helps make YAML configuration files more readable.',
  },
  {
    question: 'Is this YAML formatter free?',
    answer:
      'Yes, completely free with unlimited usage. No registration or payment required.',
  },
  {
    question: 'Can I validate YAML syntax?',
    answer:
      'Yes, our YAML formatter includes a validator that checks for syntax errors, indentation issues, and structural problems common in YAML files.',
  },
  {
    question: 'Is my YAML data safe?',
    answer:
      'Absolutely. All YAML processing happens in your browser. No data is sent to any server, ensuring your configuration files remain private.',
  },
];

export const DIFF_CHECKER_FAQS: FAQItem[] = [
  {
    question: 'What is a diff checker?',
    answer:
      'A diff checker is a tool that compares two pieces of text, code, or files to find and highlight differences between them. It shows additions, deletions, and modifications in a clear, side-by-side view.',
  },
  {
    question: 'Can I compare JSON and XML files?',
    answer:
      'Yes, our diff checker supports plain text, code, JSON, and XML comparison with syntax highlighting for each format.',
  },
  {
    question: 'Is this diff checker free?',
    answer:
      'Yes, 100% free with unlimited comparisons. No registration needed.',
  },
  {
    question: 'Does the diff checker work offline?',
    answer:
      'Yes, since all processing happens in your browser, the diff checker works offline once the page is loaded.',
  },
  {
    question: 'Is my data private when using the diff checker?',
    answer:
      'Yes, all comparisons happen locally in your browser. No data is uploaded to any server, ensuring complete privacy.',
  },
];

export const ENCODER_FAQS: FAQItem[] = [
  {
    question: 'What is Base64 encoding?',
    answer:
      'Base64 encoding is a method of converting binary data into ASCII text. It\'s commonly used to encode data for transmission over text-based protocols like email or JSON.',
  },
  {
    question: 'Is Base64 encoding secure?',
    answer:
      'Base64 encoding is NOT encryption. It\'s simply a way to represent binary data as text. Anyone can decode Base64 data. Do not use it for sensitive information without proper encryption.',
  },
  {
    question: 'Can I encode files to Base64?',
    answer:
      'Yes, you can encode text, files, and images to Base64 using our tool. The encoded output can be used in HTML, CSS, or JSON.',
  },
  {
    question: 'What is URL encoding?',
    answer:
      'URL encoding converts characters into a format that can be safely transmitted over the internet in URLs. Special characters are replaced with percent-encoded values.',
  },
  {
    question: 'Is my data safe when using this encoder?',
    answer:
      'Yes, all encoding and decoding happens in your browser. No data is sent to any server.',
  },
];

export const DATA_GENERATOR_FAQS: FAQItem[] = [
  {
    question: 'What is a mock data generator?',
    answer:
      'A mock data generator creates realistic fake data based on a schema or pattern. It\'s used for testing, development, and prototyping when you need sample data.',
  },
  {
    question: 'What kind of data can I generate?',
    answer:
      'You can generate names, emails, addresses, phone numbers, dates, numbers, UUIDs, and custom data patterns based on JSON Schema specifications.',
  },
  {
    question: 'Is the generated data realistic?',
    answer:
      'Yes, the generator uses realistic patterns and formats for common data types like names, addresses, and emails to create believable test data.',
  },
  {
    question: 'Can I use this data in production?',
    answer:
      'No, generated data is for testing and development only. It should not be used as real user data in production environments.',
  },
  {
    question: 'Is this tool free?',
    answer:
      'Yes, completely free with unlimited data generation. No registration required.',
  },
];

export const JSON_TO_SQL_FAQS: FAQItem[] = [
  {
    question: 'What is JSON to SQL conversion?',
    answer:
      'JSON to SQL conversion transforms JSON data into SQL statements (INSERT, UPDATE, CREATE TABLE) that can be executed in a database to store the data.',
  },
  {
    question: 'What SQL statements can I generate?',
    answer:
      'You can generate INSERT statements (for adding data), UPDATE statements (for modifying data), and CREATE TABLE statements (for defining table structure).',
  },
  {
    question: 'Which databases are supported?',
    answer:
      'The generated SQL is compatible with most relational databases including MySQL, PostgreSQL, SQLite, SQL Server, and Oracle.',
  },
  {
    question: 'Can I convert nested JSON?',
    answer:
      'Yes, the converter can handle nested JSON objects and arrays, flattening them appropriately for SQL table structures.',
  },
  {
    question: 'Is this JSON to SQL converter free?',
    answer:
      'Yes, 100% free with no limitations. Convert unlimited JSON to SQL without registration.',
  },
];

export const RESUME_BUILDER_FAQS: FAQItem[] = [
  {
    question: 'What is an ATS-optimized resume?',
    answer:
      'An ATS-optimized resume is formatted to be easily read by Applicant Tracking Systems (ATS) that companies use to screen resumes. It uses proper formatting, keywords, and structure to pass ATS scans.',
  },
  {
    question: 'Is this resume builder free?',
    answer:
      'Yes, DevSwiftTools resume builder is completely free. Create unlimited resumes with all features at no cost.',
  },
  {
    question: 'Does the resume builder provide AI suggestions?',
    answer:
      'Yes, the builder includes AI-powered suggestions for improving your resume content, identifying weak phrases, missing metrics, and providing keyword optimization.',
  },
  {
    question: 'Can I export my resume as PDF?',
    answer:
      'Yes, you can export your resume as PDF or HTML. Both formats are ATS-friendly and professionally formatted.',
  },
  {
    question: 'Is my resume data private?',
    answer:
      'Yes, all resume data is stored locally in your browser. Nothing is sent to any server unless you explicitly export or share your resume.',
  },
  {
    question: 'What makes this the best resume builder?',
    answer:
      'Our resume builder combines ATS optimization, AI-powered suggestions, real-time analysis, professional templates, and complete privacy - all for free. It\'s designed specifically for developers and tech professionals.',
  },
];

export const HOME_PAGE_FAQS: FAQItem[] = [
  {
    question: 'What is DevSwiftTools?',
    answer:
      'DevSwiftTools is a privacy-first platform offering free developer utilities including JSON/XML/YAML formatters, diff checker, base64 encoder, data generator, JSON to SQL converter, and ATS resume builder. All tools work client-side in your browser.',
  },
  {
    question: 'Are all tools free to use?',
    answer:
      'Yes, all DevSwiftTools are 100% free with no limitations, no ads, and no registration required. Use them as much as you need.',
  },
  {
    question: 'Is my data safe and private?',
    answer:
      'Yes, all processing happens in your browser using JavaScript. Your data never leaves your device and is never sent to any server. We cannot see or store your data.',
  },
  {
    question: 'Do I need to create an account?',
    answer:
      'No, you can use all tools immediately without creating an account or providing any information.',
  },
  {
    question: 'Do the tools work offline?',
    answer:
      'Yes, once the page is loaded, all tools work offline since all processing happens in your browser.',
  },
  {
    question: 'What browsers are supported?',
    answer:
      'DevSwiftTools works on all modern browsers including Chrome, Firefox, Safari, Edge, and Opera.',
  },
];
