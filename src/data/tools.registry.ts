/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH FOR ALL TOOLS
 * ============================================================================
 *
 * This file is the ONLY place where tool metadata should be defined.
 *
 * Used by:
 * - Sidebar navigation
 * - Footer tool links
 * - Documentation page
 * - Sitemap generation
 * - SEO metadata
 *
 * When adding a new tool:
 * 1. Add entry to this file with complete metadata
 * 2. Sidebar, Footer, and Docs will auto-update
 * 3. Add detailed documentation fields
 *
 * ============================================================================
 */

export interface ToolOption {
  name: string;
  description: string;
  type?: 'toggle' | 'select' | 'slider' | 'input';
  defaultValue?: string | boolean | number;
}

export interface ToolExample {
  title: string;
  input: string;
  output: string;
  description?: string;
}

export interface ToolDefinition {
  id: string;
  name: string;
  shortName?: string; // For sidebar/footer if different from name
  description: string;
  longDescription?: string; // Extended description for docs page
  category: 'formatters' | 'converters' | 'data-security' | 'development' | 'encoding';
  route: string;

  // Documentation fields
  features?: string[];
  useCases?: string[];
  options?: ToolOption[];
  examples?: ToolExample[];
  notes?: string[];
  limitations?: string[];

  // UI metadata
  icon?: string; // Lucide icon name
  badge?: string; // e.g., "New", "Hot", "Beta"
  isPopular?: boolean;
}

export const TOOL_CATEGORIES = {
  formatters: {
    id: 'formatters',
    title: 'Formatters',
    description: 'Beautify and validate code with smart formatting options',
  },
  converters: {
    id: 'converters',
    title: 'Converters',
    description: 'Convert between different data formats seamlessly',
  },
  'data-security': {
    id: 'data-security',
    title: 'Data & Security',
    description: 'Generate secure data, hashes, and encryption utilities',
  },
  development: {
    id: 'development',
    title: 'Development',
    description: 'Essential developer utilities and helpers',
  },
  encoding: {
    id: 'encoding',
    title: 'Encoding / Decoding',
    description: 'Encode and decode data in various formats',
  },
} as const;

/**
 * ============================================================================
 * ALL TOOLS REGISTRY
 * ============================================================================
 */
export const TOOLS_REGISTRY: ToolDefinition[] = [
  // ==================== FORMATTERS ====================
  {
    id: 'json-formatter',
    name: 'JSON Formatter',
    description: 'Format, validate, and beautify JSON with syntax highlighting',
    longDescription: 'A powerful JSON formatter that beautifies, validates, minifies, and sorts JSON data. Features real-time validation, customizable indentation, and smart formatting options. Perfect for developers working with APIs, configuration files, and data structures.',
    category: 'formatters',
    route: '/tools/json-formatter',
    icon: 'Braces',
    isPopular: true,
    features: [
      'Format and beautify JSON with customizable indentation (2, 4 spaces, or tabs)',
      'Minify JSON to remove all unnecessary whitespace',
      'Real-time syntax validation with detailed error messages',
      'Sort object keys alphabetically (ascending/descending)',
      'Syntax highlighting for improved readability',
      'Auto-format on paste option',
      'Line numbers for easy navigation',
      'One-click copy to clipboard',
    ],
    useCases: [
      'Debugging API responses',
      'Formatting configuration files',
      'Validating JSON structure before deployment',
      'Cleaning up minified JSON for readability',
      'Sorting JSON keys for consistent formatting',
      'Preparing JSON for documentation',
    ],
    options: [
      {
        name: 'Auto Format',
        description: 'Automatically format JSON as you type',
        type: 'toggle',
        defaultValue: false,
      },
      {
        name: 'Smart Format',
        description: 'Expand string values that contain JSON (common in logs and queue messages) into real nested objects',
        type: 'toggle',
        defaultValue: true,
      },
      {
        name: 'Indentation',
        description: 'Number of spaces for indentation',
        type: 'select',
        defaultValue: '2',
      },
      {
        name: 'Sort Keys',
        description: 'Sort object keys alphabetically',
        type: 'select',
        defaultValue: 'none',
      },
      {
        name: 'Minify',
        description: 'Remove all whitespace and line breaks',
        type: 'toggle',
        defaultValue: false,
      },
    ],
    examples: [
      {
        title: 'Basic Formatting',
        input: '{"name":"John","age":30,"city":"New York"}',
        output: '{\n  "name": "John",\n  "age": 30,\n  "city": "New York"\n}',
        description: 'Convert compact JSON to readable format',
      },
      {
        title: 'Smart Format: nested JSON strings',
        input: String.raw`{"id":7,"event":"signup","payload":"{\"user\":{\"name\":\"Ada\",\"langs\":[\"go\",\"ts\"]}}"}`,
        output: '{\n  "id": 7,\n  "event": "signup",\n  "payload": {\n    "user": {\n      "name": "Ada",\n      "langs": [\n        "go",\n        "ts"\n      ]\n    }\n  }\n}',
        description: 'With Smart on, JSON stored as an escaped string is decoded and formatted with the rest, at any depth. With it off, the string stays one escaped line.',
      },
      {
        title: 'Sort Keys',
        input: '{"z": 1, "a": 2, "m": 3}',
        output: '{\n  "a": 2,\n  "m": 3,\n  "z": 1\n}',
        description: 'Alphabetically sort object keys',
      },
    ],
    notes: [
      'All processing happens client-side in your browser',
      'Supports large JSON files (up to 10MB tested)',
      'Preserves data types (numbers, booleans, null)',
    ],
  },
  {
    id: 'xml-formatter',
    name: 'XML Formatter',
    description: 'Format and beautify XML with proper indentation',
    longDescription: 'Professional XML formatter with validation, syntax highlighting, and customizable formatting options. Handles complex XML structures including namespaces, attributes, and CDATA sections.',
    category: 'formatters',
    route: '/tools/xml-formatter',
    icon: 'Code',
    features: [
      'Format and beautify XML documents',
      'Validate XML syntax',
      'Customizable indentation levels',
      'Syntax highlighting',
      'Preserve or normalize whitespace',
      'Handle XML namespaces correctly',
      'CDATA section support',
    ],
    useCases: [
      'Formatting API responses (SOAP, RSS, Atom)',
      'Cleaning up configuration files',
      'Preparing XML for documentation',
      'Debugging XML structure issues',
    ],
    options: [
      {
        name: 'Indentation',
        description: 'Spaces for each level',
        type: 'select',
        defaultValue: '2',
      },
      {
        name: 'Preserve Whitespace',
        description: 'Keep original whitespace in text nodes',
        type: 'toggle',
        defaultValue: false,
      },
    ],
    examples: [
      {
        title: 'Basic XML Formatting',
        input: '<root><person><name>John</name><age>30</age></person></root>',
        output: '<root>\n  <person>\n    <name>John</name>\n    <age>30</age>\n  </person>\n</root>',
      },
    ],
  },
  {
    id: 'yaml-formatter',
    name: 'YAML Formatter',
    description: 'Format and validate YAML with syntax highlighting',
    longDescription: 'Comprehensive YAML formatter supporting YAML 1.2 specification. Format, validate, and beautify YAML configuration files with intelligent indentation and syntax validation.',
    category: 'formatters',
    route: '/tools/yaml-formatter',
    icon: 'FileCode',
    features: [
      'Format YAML with consistent indentation',
      'Validate YAML syntax',
      'Syntax highlighting',
      'Support for complex YAML features (anchors, aliases, multiline strings)',
      'Configurable indentation (2 or 4 spaces)',
    ],
    useCases: [
      'Formatting Kubernetes manifests',
      'Cleaning up Docker Compose files',
      'Validating CI/CD configuration (GitHub Actions, GitLab CI)',
      'Organizing Ansible playbooks',
    ],
    options: [
      {
        name: 'Indentation',
        description: 'Spaces for each level',
        type: 'select',
        defaultValue: '2',
      },
    ],
    examples: [
      {
        title: 'Kubernetes Manifest',
        input: 'apiVersion: v1\nkind: Pod\nmetadata:\nname: nginx',
        output: 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: nginx',
      },
    ],
  },
  {
    id: 'sql-formatter',
    name: 'SQL Formatter',
    description: 'Beautify and format SQL queries with syntax highlighting',
    longDescription: 'Advanced SQL formatter supporting multiple SQL dialects (MySQL, PostgreSQL, SQL Server, Oracle). Format complex queries with proper indentation, keyword capitalization, and syntax highlighting.',
    category: 'formatters',
    route: '/tools/sql-formatter',
    icon: 'Database',
    features: [
      'Format SQL queries with proper indentation',
      'Support for multiple SQL dialects',
      'Keyword capitalization options',
      'Syntax highlighting',
      'Handle complex nested queries',
      'Format CTEs and window functions',
    ],
    useCases: [
      'Cleaning up minified SQL',
      'Standardizing query formatting across teams',
      'Debugging complex joins and subqueries',
      'Preparing SQL for documentation',
    ],
    options: [
      {
        name: 'Indentation',
        description: 'Spaces for indentation',
        type: 'select',
        defaultValue: '2',
      },
      {
        name: 'Uppercase Keywords',
        description: 'Convert SQL keywords to uppercase',
        type: 'toggle',
        defaultValue: true,
      },
    ],
  },
  {
    id: 'html-formatter',
    name: 'HTML Formatter',
    description: 'Format HTML with proper indentation and structure',
    longDescription: 'Professional HTML formatter that beautifies HTML markup with configurable indentation, handles inline vs. block elements intelligently, and preserves important formatting.',
    category: 'formatters',
    route: '/tools/html-formatter',
    icon: 'Code2',
    features: [
      'Format HTML with proper nesting',
      'Intelligent inline vs. block element handling',
      'Preserve or normalize whitespace',
      'Syntax highlighting',
      'Self-closing tag support',
    ],
    useCases: [
      'Cleaning up minified HTML',
      'Formatting email templates',
      'Preparing HTML for code reviews',
    ],
  },
  {
    id: 'json5-formatter',
    name: 'JSON5 Formatter',
    description: 'Format JSON5 with comments and trailing commas support',
    longDescription: 'Format and validate JSON5, the more human-friendly JSON variant that supports comments, trailing commas, unquoted keys, and more.',
    category: 'formatters',
    route: '/tools/json5-formatter',
    icon: 'Braces',
    features: [
      'Format JSON5 with all extended syntax features',
      'Preserve comments (single-line and multi-line)',
      'Support trailing commas',
      'Unquoted keys support',
      'Syntax highlighting',
    ],
    useCases: [
      'Formatting configuration files (tsconfig.json, .babelrc)',
      'Working with package.json comments',
    ],
  },

  // ==================== CONVERTERS ====================
  {
    id: 'json-to-sql',
    name: 'JSON to SQL Converter',
    shortName: 'JSON to SQL',
    description: 'Convert JSON data to SQL INSERT statements',
    longDescription: 'Transform JSON arrays and objects into SQL INSERT statements. Automatically detects schema, handles data types, and generates production-ready SQL code for any database.',
    category: 'converters',
    route: '/tools/json-to-sql',
    icon: 'ArrowRightLeft',
    features: [
      'Auto-detect table schema from JSON structure',
      'Generate CREATE TABLE statements',
      'Generate INSERT statements with proper escaping',
      'Support for nested objects (flattening options)',
      'Handle arrays and complex data types',
      'Multiple SQL dialect support',
    ],
    useCases: [
      'Importing JSON API data into databases',
      'Migrating data from NoSQL to SQL databases',
      'Generating test data for SQL databases',
      'Creating SQL from configuration files',
    ],
    examples: [
      {
        title: 'Simple JSON to SQL',
        input: '[{"id": 1, "name": "John", "age": 30}]',
        output: 'CREATE TABLE users (\n  id INT,\n  name VARCHAR(255),\n  age INT\n);\n\nINSERT INTO users (id, name, age) VALUES (1, \'John\', 30);',
      },
    ],
  },
  {
    id: 'json-to-csv',
    name: 'JSON to CSV Converter',
    shortName: 'JSON to CSV',
    description: 'Convert JSON arrays to CSV format',
    longDescription: 'Convert JSON data to CSV format with customizable delimiters, quote characters, and header options. Perfect for exporting data to Excel or other spreadsheet applications.',
    category: 'converters',
    route: '/tools/json-to-csv',
    icon: 'FileSpreadsheet',
    features: [
      'Convert JSON arrays to CSV',
      'Automatic header detection',
      'Custom delimiter support',
      'Handle nested objects',
      'Escape special characters',
      'Download as .csv file',
    ],
    useCases: [
      'Exporting API data to Excel',
      'Creating reports from JSON logs',
      'Data analysis and visualization',
    ],
  },
  {
    id: 'base64-to-image',
    name: 'Base64 to Image Converter',
    shortName: 'Base64 to Image',
    description: 'Decode Base64 strings to images',
    longDescription: 'Convert Base64-encoded strings to images. Supports all major image formats (PNG, JPG, GIF, SVG, WebP) with preview and download capabilities.',
    category: 'converters',
    route: '/tools/base64-to-image',
    icon: 'Image',
    features: [
      'Decode Base64 to image',
      'Preview decoded image',
      'Download in original format',
      'Support for all image formats',
      'Automatic format detection',
    ],
    useCases: [
      'Extracting images from Base64 data URLs',
      'Debugging embedded images in HTML/CSS',
      'Converting data URIs to files',
    ],
  },
  {
    id: 'md-to-html',
    name: 'Markdown to HTML Converter',
    shortName: 'Markdown to HTML',
    description: 'Convert Markdown to HTML with syntax highlighting',
    longDescription: 'Professional Markdown to HTML converter supporting GitHub-flavored Markdown, tables, code blocks with syntax highlighting, and custom styling options.',
    category: 'converters',
    route: '/tools/md-to-html',
    icon: 'FileCode',
    features: [
      'GitHub-flavored Markdown support',
      'Syntax highlighting for code blocks',
      'Table support',
      'Task list support',
      'Emoji support',
      'Custom CSS styling options',
    ],
    useCases: [
      'Converting README files for websites',
      'Generating HTML from documentation',
      'Creating blog posts from Markdown',
    ],
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    description: 'Convert between different units of measurement',
    longDescription: 'Comprehensive unit converter supporting length, weight, temperature, area, volume, time, and more. Precise conversions with real-time results.',
    category: 'converters',
    route: '/tools/unit-converter',
    icon: 'Scale',
    features: [
      'Multiple unit categories (length, weight, temperature, etc.)',
      'Real-time conversion',
      'High precision calculations',
      'Common and scientific units',
    ],
    useCases: [
      'Converting metric to imperial units',
      'Temperature conversions',
      'Scientific calculations',
    ],
  },
  {
    id: 'yaml-to-json',
    name: 'YAML to JSON Converter',
    shortName: 'YAML to JSON',
    description: 'Convert YAML to JSON format',
    longDescription: 'Convert YAML format to JSON with proper formatting. Maintains data integrity and handles complex structures including anchors, aliases, and multiline strings.',
    category: 'converters',
    route: '/tools/yaml-to-json',
    icon: 'FileJson',
    features: [
      'Convert YAML to JSON',
      'Preserve data types',
      'Handle complex structures',
      'Syntax validation',
      'Pretty print JSON output',
    ],
    useCases: [
      'Converting config files to JSON',
      'API format conversions',
      'Documentation format changes',
    ],
  },
  {
    id: 'json-to-yaml',
    name: 'JSON to YAML Converter',
    shortName: 'JSON to YAML',
    description: 'Convert JSON to YAML format',
    longDescription: 'Convert JSON format to YAML with proper formatting. Maintains data integrity and creates clean, readable YAML output.',
    category: 'converters',
    route: '/tools/json-to-yaml',
    icon: 'FileCode',
    features: [
      'Convert JSON to YAML',
      'Preserve data types',
      'Handle complex structures',
      'Syntax validation',
      'Clean YAML formatting',
    ],
    useCases: [
      'Converting config files to YAML',
      'Creating Kubernetes configs',
      'Docker Compose file generation',
    ],
  },
  {
    id: 'csv-to-json',
    name: 'CSV to JSON Converter',
    shortName: 'CSV to JSON',
    description: 'Convert CSV format to JSON arrays',
    longDescription: 'Convert CSV data to JSON format with automatic header detection and type inference. Perfect for importing spreadsheet data into applications.',
    category: 'converters',
    route: '/tools/csv-to-json',
    icon: 'FileJson',
    features: [
      'Convert CSV to JSON arrays',
      'Automatic header detection',
      'Optional type conversion that keeps IDs as text',
      'Handle quoted fields',
      'Escape special characters',
      'Pretty print JSON output',
    ],
    useCases: [
      'Importing Excel data to applications',
      'Converting spreadsheet exports',
      'Data migration and transformation',
    ],
  },

  // ==================== DATA & SECURITY ====================
  {
    id: 'schema-generator',
    name: 'Schema Generator',
    description: 'Generate JSON Schema, TypeScript interfaces, and more from JSON',
    longDescription: 'Powerful schema generator that analyzes JSON data and creates TypeScript interfaces, JSON Schema, GraphQL types, and database schemas. Perfect for type-safe development.',
    category: 'data-security',
    route: '/tools/schema-generator',
    icon: 'FileJson',
    features: [
      'Generate TypeScript interfaces from JSON',
      'Create JSON Schema (draft-07)',
      'Generate GraphQL types',
      'Create SQL CREATE TABLE statements',
      'Infer types from sample data',
      'Handle nested structures and arrays',
    ],
    useCases: [
      'Creating TypeScript types from API responses',
      'Generating validation schemas',
      'Documenting API contracts',
      'Database schema design',
    ],
    examples: [
      {
        title: 'JSON to TypeScript',
        input: '{"name": "John", "age": 30, "active": true}',
        output: 'interface Root {\n  name: string;\n  age: number;\n  active: boolean;\n}',
      },
    ],
  },
  {
    id: 'mock-data-generator',
    name: 'Mock Data Generator',
    description: 'Generate realistic mock data for testing',
    longDescription: 'Generate realistic mock data including names, emails, addresses, phone numbers, dates, and custom formats. Perfect for testing, prototyping, and database seeding.',
    category: 'data-security',
    route: '/tools/mock-data-generator',
    icon: 'Database',
    features: [
      'Generate realistic user data (names, emails, addresses)',
      'Custom data templates',
      'Multiple output formats (JSON, CSV, SQL)',
      'Bulk generation (up to 10,000 records)',
      'Locale support for international data',
      'Custom field types and patterns',
    ],
    useCases: [
      'Creating test data for development',
      'Database seeding',
      'API testing and mocking',
      'UI prototyping',
    ],
  },
  {
    id: 'uuid-generator',
    name: 'UUID/GUID Generator',
    shortName: 'UUID/GUID Gen',
    description: 'Generate UUIDs and GUIDs (v1, v4, v5)',
    longDescription: 'Generate cryptographically secure UUIDs (Universally Unique Identifiers) supporting multiple versions: v1 (timestamp-based), v4 (random), and v5 (namespace-based).',
    category: 'data-security',
    route: '/tools/uuid-generator',
    icon: 'Hash',
    features: [
      'Generate UUID v1 (timestamp-based)',
      'Generate UUID v4 (random)',
      'Generate UUID v5 (namespace-based)',
      'Bulk generation',
      'Copy individual or all UUIDs',
      'Validation of existing UUIDs',
    ],
    useCases: [
      'Database primary keys',
      'Session IDs',
      'Transaction identifiers',
      'File naming',
    ],
  },
  {
    id: 'password-generator',
    name: 'Password Generator',
    shortName: 'Password Gen',
    description: 'Generate secure random passwords',
    longDescription: 'Generate cryptographically secure random passwords with customizable length, character sets, and complexity requirements. Includes password strength meter and entropy calculation.',
    category: 'data-security',
    route: '/tools/password-generator',
    icon: 'Lock',
    features: [
      'Customizable password length',
      'Character set options (uppercase, lowercase, numbers, symbols)',
      'Exclude ambiguous characters option',
      'Password strength indicator',
      'Bulk generation',
      'Passphrase generation',
      'Entropy calculation',
    ],
    useCases: [
      'Creating secure user passwords',
      'Generating API keys',
      'Database credentials',
      'WiFi passwords',
    ],
  },
  {
    id: 'base64-generator',
    name: 'Base64 Encoder/Decoder',
    shortName: 'Base64 Encode',
    description: 'Encode and decode Base64 strings',
    longDescription: 'Encode text and files to Base64 format and decode Base64 strings back to original content. Supports text encoding and file uploads.',
    category: 'data-security',
    route: '/tools/base64-generator',
    icon: 'Binary',
    features: [
      'Encode text to Base64',
      'Decode Base64 to text',
      'Encode files to Base64',
      'URL-safe Base64 encoding',
      'Auto-detect and decode',
    ],
    useCases: [
      'Encoding credentials for HTTP Basic Auth',
      'Embedding small images in CSS/HTML',
      'Data URLs for inline resources',
      'Email attachment encoding',
    ],
  },
  {
    id: 'hash-generator',
    name: 'Hash Generator',
    shortName: 'SHA-256 Hash',
    description: 'Generate cryptographic hashes (MD5, SHA-1, SHA-256, SHA-512)',
    longDescription: 'Generate cryptographic hashes using industry-standard algorithms including MD5, SHA-1, SHA-256, SHA-512, and more. Includes HMAC support for message authentication.',
    category: 'data-security',
    route: '/tools/hash-generator',
    icon: 'Hash',
    features: [
      'Multiple hash algorithms (MD5, SHA-1, SHA-256, SHA-512)',
      'HMAC support with custom keys',
      'File hashing support',
      'Hex and Base64 output formats',
      'Real-time hash generation',
    ],
    useCases: [
      'Verifying file integrity',
      'Password hashing (development only)',
      'Generating checksums',
      'Digital signatures',
    ],
    notes: [
      'MD5 and SHA-1 are not recommended for security-critical applications',
      'Use SHA-256 or SHA-512 for production systems',
    ],
  },

  // ==================== DEVELOPMENT ====================
  {
    id: 'diffchecker',
    name: 'Diff Checker',
    description: 'Compare text and code with word-level highlighting',
    longDescription: 'Advanced diff tool that compares two text inputs side-by-side with line-by-line and word-level highlighting. Perfect for code reviews, document comparison, and debugging.',
    category: 'development',
    route: '/tools/diffchecker',
    icon: 'GitCompare',
    isPopular: true,
    features: [
      'Side-by-side text comparison',
      'Line-by-line diff highlighting',
      'Word-level change detection',
      'Syntax highlighting for code',
      'Swap left/right panels',
      'Export diff results',
    ],
    useCases: [
      'Code review and comparison',
      'Document version comparison',
      'Configuration file changes',
      'Debugging text differences',
    ],
  },
  // {
  //   id: 'ai-humanizer',
  //   name: 'AI Humanizer',
  //   description: 'Transform AI-generated text into natural, human-like writing',
  //   longDescription: 'Convert AI-generated content into natural, human-like writing. Adjust tone, complexity, and sentence structure to make text sound more authentic and engaging. Removes common AI patterns and adds conversational elements.',
  //   category: 'development',
  //   route: '/tools/ai-humanizer',
  //   icon: 'Wand2',
  //   badge: 'New',
  //   features: [
  //     'Multiple tone options (natural, formal, casual, friendly)',
  //     'Adjustable complexity level (1-10 scale)',
  //     'Variable sentence structure for natural flow',
  //     'Removes common AI writing patterns',
  //     'Adds contractions and natural transitions',
  //     'Real-time statistics on changes made',
  //     'Preserves original meaning and intent',
  //     'Client-side processing for privacy',
  //   ],
  //   useCases: [
  //     'Improving AI-generated blog posts and articles',
  //     'Making chatbot responses sound more natural',
  //     'Humanizing automated email content',
  //     'Refining AI-written documentation',
  //     'Polishing AI-generated marketing copy',
  //     'Converting formal AI text to conversational tone',
  //   ],
  //   options: [
  //     {
  //       name: 'Tone',
  //       description: 'Adjust the writing style from formal to casual',
  //       type: 'select',
  //       defaultValue: 'natural',
  //     },
  //     {
  //       name: 'Complexity',
  //       description: 'Control vocabulary sophistication (1=simple, 10=advanced)',
  //       type: 'slider',
  //       defaultValue: 5,
  //     },
  //     {
  //       name: 'Variability',
  //       description: 'Adjust sentence structure diversity for natural flow',
  //       type: 'slider',
  //       defaultValue: 5,
  //     },
  //   ],
  //   examples: [
  //     {
  //       title: 'Formal to Natural',
  //       input: 'The utilization of this methodology will facilitate enhanced optimization of your workflow processes. It is important to note that substantial improvements can be achieved.',
  //       output: 'Using this method will help optimize your workflow. You can achieve big improvements.',
  //       description: 'Simplify overly formal AI writing',
  //     },
  //     {
  //       title: 'Add Contractions',
  //       input: 'You will not be able to access the system until you have completed the verification process. We are confident that you will find it straightforward.',
  //       output: 'You won\'t be able to access the system until you\'ve completed verification. We\'re confident you\'ll find it straightforward.',
  //       description: 'Make text more conversational with contractions',
  //     },
  //     {
  //       title: 'Remove AI Patterns',
  //       input: 'In the realm of software development, it is worth noting that delving into the intricacies of AI can ensure that enhanced functionality is achieved.',
  //       output: 'In software development, exploring AI can help achieve better functionality.',
  //       description: 'Remove typical AI phrases and redundancy',
  //     },
  //   ],
  //   notes: [
  //     'All text processing happens in your browser - your data never leaves your device',
  //     'Best results with AI-generated content that sounds overly formal or robotic',
  //     'Experiment with different tone and complexity settings for optimal results',
  //     'The tool preserves the core meaning while improving natural flow',
  //   ],
  //   limitations: [
  //     'Works best with English text',
  //     'May require manual adjustment for highly technical content',
  //     'Effectiveness depends on the quality of input text',
  //   ],
  // },
];

/**
 * ============================================================================
 * HELPER FUNCTIONS
 * ============================================================================
 */

/**
 * Get all tools grouped by category
 */
export function getToolsByCategory() {
  const grouped: Record<string, ToolDefinition[]> = {};

  TOOLS_REGISTRY.forEach((tool) => {
    if (!grouped[tool.category]) {
      grouped[tool.category] = [];
    }
    grouped[tool.category].push(tool);
  });

  return grouped;
}

/**
 * Get tool by ID
 */
export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.id === id);
}

/**
 * Get tool by route
 */
export function getToolByRoute(route: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.route === route);
}

/**
 * Get all popular tools
 */
export function getPopularTools(): ToolDefinition[] {
  return TOOLS_REGISTRY.filter((tool) => tool.isPopular);
}

/**
 * Search tools by name or description
 */
export function searchTools(query: string): ToolDefinition[] {
  const lowerQuery = query.toLowerCase();
  return TOOLS_REGISTRY.filter(
    (tool) =>
      tool.name.toLowerCase().includes(lowerQuery) ||
      tool.description.toLowerCase().includes(lowerQuery) ||
      tool.category.toLowerCase().includes(lowerQuery)
  );
}
