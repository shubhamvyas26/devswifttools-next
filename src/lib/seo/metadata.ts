/**
 * Enterprise-Grade SEO Metadata Utilities
 *
 * Features:
 * - Dynamic metadata generation
 * - Open Graph & Twitter Cards
 * - Structured data (JSON-LD)
 * - Keyword optimization
 * - Clean URLs
 */

import type { Metadata } from 'next';

/* ============================================
   CONSTANTS
============================================ */

export const SITE_CONFIG = {
  name: 'DevSwiftTools',
  url: 'https://devswifttools.com',
  description:
    'Privacy-first developer utilities: JSON/XML/YAML formatter, ATS-optimized resume builder, diff checker, base64 encoder/decoder, mock data generator, JSON to SQL converter. All processing in your browser.',
  keywords: [
    // Core brand
    'developer tools',
    'online dev tools',
    'free developer tools',
    'privacy-first tools',
    'browser-based tools',
    'client-side tools',

    // Formatters
    'json formatter',
    'json beautifier',
    'json prettify',
    'json pretty print',
    'json minify',
    'json validator',
    'xml formatter',
    'xml beautifier',
    'xml prettify',
    'yaml formatter',
    'yaml beautifier',
    'format json online',
    'format xml online',
    'format yaml online',
    'online formatter',

    // Data tools
    'data generator',
    'mock data generator',
    'json schema generator',
    'fake data generator',
    'test data generator',
    'random data generator',

    // Diff checker
    'diff checker',
    'find difference',
    'compare files',
    'text diff',
    'code diff',
    'json diff',
    'xml diff',
    'online diff checker',

    // Encoder/Decoder
    'base64 encode',
    'base64 decode',
    'url encode',
    'url decode',
    'encode decode',
    'encoder decoder',
    'base64 encoder',
    'base64 decoder',

    // JSON to SQL
    'json to sql',
    'convert json to sql',
    'json to sql converter',
    'json sql converter',
    'json to sql converter online',

    // Resume builder
    'resume builder',
    'cv builder',
    'ats resume',
    'ats-optimized resume',
    'online resume builder',
    'free resume builder',
    'resume maker',
    'cv maker',
    'ats resume builder',
    'best resume builder',

    // Features
    'offline tools',
    'no data collection',
    'secure tools',
  ],
  creator: 'Shubham Vyas',
  ogImage: '/og-image.jpg',
  twitterHandle: '@devswifttools',
};

/* ============================================
   TOOL METADATA
============================================ */

interface ToolMetadataParams {
  title: string;
  description: string;
  keywords: readonly string[];
  path: string;
  ogImage?: string;
}

export function generateToolMetadata(params: ToolMetadataParams): Metadata {
  const { title, description, keywords, path, ogImage } = params;

  const url = `${SITE_CONFIG.url}${path}`;
  const image = ogImage || SITE_CONFIG.ogImage;

  return {
    metadataBase: new URL(SITE_CONFIG.url),
    title: `${title} | ${SITE_CONFIG.name}`,
    description,
    keywords: [...keywords, ...SITE_CONFIG.keywords],
    authors: [{ name: SITE_CONFIG.creator }],
    creator: SITE_CONFIG.creator,

    // Open Graph
    openGraph: {
      type: 'website',
      url,
      siteName: SITE_CONFIG.name,
      title,
      description,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },

    // Twitter
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
      creator: SITE_CONFIG.twitterHandle,
    },

    // Robots
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },

    // Alternate
    alternates: {
      canonical: url,
    },
  };
}

/* ============================================
   TOOL DEFINITIONS
============================================ */

export const TOOL_METADATA = {
  jsonFormatter: {
    title: 'JSON Formatter & Validator - Free Online JSON Beautifier',
    description:
      'Free online JSON formatter, beautifier, and validator. Format, prettify, minify, and validate JSON instantly with syntax highlighting. 100% client-side, privacy-first. No data leaves your browser.',
    keywords: [
      'json formatter',
      'json beautifier',
      'json prettify',
      'json pretty print',
      'json minify',
      'json validator',
      'format json online',
      'beautify json',
      'validate json',
      'json lint',
      'online json formatter',
      'free json formatter',
      'best json formatter',
    ],
    path: '/tools/json-formatter',
  },

  xmlFormatter: {
    title: 'XML Formatter & Validator - Free Online XML Beautifier',
    description:
      'Free online XML formatter and validator. Beautify, format, and validate XML documents instantly with syntax highlighting. Privacy-first, client-side processing. No server uploads.',
    keywords: [
      'xml formatter',
      'xml beautifier',
      'xml prettify',
      'xml validator',
      'format xml online',
      'beautify xml',
      'validate xml',
      'xml pretty print',
      'online xml formatter',
      'free xml formatter',
    ],
    path: '/tools/xml-formatter',
  },

  yamlFormatter: {
    title: 'YAML Formatter & Validator - Free Online YAML Beautifier',
    description:
      'Free online YAML formatter and validator. Format, beautify, and validate YAML files instantly with syntax highlighting. Privacy-focused, all processing in your browser.',
    keywords: [
      'yaml formatter',
      'yaml beautifier',
      'yaml prettify',
      'yaml validator',
      'format yaml online',
      'beautify yaml',
      'validate yaml',
      'yaml lint',
      'online yaml formatter',
      'free yaml formatter',
    ],
    path: '/tools/yaml-formatter',
  },

  sqlFormatter: {
    title: 'SQL Formatter & Beautifier - Free Online SQL Prettifier',
    description:
      'Free online SQL formatter and beautifier. Format, prettify, and beautify SQL queries instantly with syntax highlighting. Supports MySQL, PostgreSQL, SQLite, and more. Privacy-first, client-side processing.',
    keywords: [
      'sql formatter',
      'sql beautifier',
      'sql prettify',
      'format sql online',
      'beautify sql',
      'sql pretty print',
      'online sql formatter',
      'free sql formatter',
      'mysql formatter',
      'postgresql formatter',
    ],
    path: '/tools/sql-formatter',
  },

  htmlFormatter: {
    title: 'HTML Formatter & Beautifier - Free Online HTML Prettifier',
    description:
      'Free online HTML formatter and beautifier. Format, prettify, minify, and validate HTML code instantly with syntax highlighting. Privacy-first, all processing in your browser.',
    keywords: [
      'html formatter',
      'html beautifier',
      'html prettify',
      'html validator',
      'format html online',
      'beautify html',
      'html minify',
      'html pretty print',
      'online html formatter',
      'free html formatter',
    ],
    path: '/tools/html-formatter',
  },

  json5Formatter: {
    title: 'JSON5 Formatter & Validator - Free Online JSON5 Beautifier',
    description:
      'Free online JSON5 formatter and validator. Format, beautify, and convert JSON5 to JSON instantly with syntax highlighting. Privacy-first, client-side processing. No server uploads.',
    keywords: [
      'json5 formatter',
      'json5 beautifier',
      'json5 prettify',
      'json5 validator',
      'format json5 online',
      'beautify json5',
      'json5 to json',
      'json5 converter',
      'online json5 formatter',
      'free json5 formatter',
    ],
    path: '/tools/json5-formatter',
  },

  diffChecker: {
    title: 'Diff Checker - Compare Files, Text, JSON & XML Online',
    description:
      'Free online diff checker to compare files, text, code, JSON, and XML. Side-by-side comparison with syntax highlighting. Find differences instantly. Privacy-first, client-side processing.',
    keywords: [
      'diff checker',
      'find difference',
      'compare files',
      'text diff',
      'code diff',
      'json diff',
      'xml diff',
      'text compare',
      'file compare',
      'difference checker',
      'online diff checker',
      'free diff checker',
      'best diff checker',
    ],
    path: '/diffchecker',
  },

  encoder: {
    title: 'Base64 & URL Encoder/Decoder - Free Online Tool',
    description:
      'Free online Base64 encoder/decoder and URL encoder/decoder. Encode and decode text, files, and data instantly. Secure, privacy-first, all processing in your browser. No server uploads.',
    keywords: [
      'base64 encode',
      'base64 decode',
      'url encode',
      'url decode',
      'encoder decoder',
      'base64 encoder',
      'base64 decoder',
      'url encoder',
      'url decoder',
      'encode decode online',
      'online encoder',
      'free encoder decoder',
    ],
    path: '/encoder',
  },

  dataGenerator: {
    title: 'Mock Data Generator - Generate Test Data from JSON Schema',
    description:
      'Generate realistic mock data and test data from JSON Schema. Perfect for API testing, development, and prototyping. Privacy-first, client-side generation. No server required.',
    keywords: [
      'mock data generator',
      'json schema generator',
      'fake data generator',
      'test data generator',
      'random data generator',
      'generate mock data',
      'data factory',
      'dummy data generator',
      'online data generator',
      'free data generator',
    ],
    path: '/generation',
  },

  jsonToSQL: {
    title: 'JSON to SQL Converter - Convert JSON to SQL Online Free',
    description:
      'Free online JSON to SQL converter. Convert JSON data to SQL INSERT, UPDATE, or CREATE TABLE statements instantly. Perfect for database imports and migrations. Privacy-first, client-side processing.',
    keywords: [
      'json to sql',
      'convert json to sql',
      'json to sql converter',
      'json sql converter',
      'json to sql converter online',
      'json to insert statement',
      'json to database',
      'json to table',
      'online json to sql',
      'free json to sql converter',
    ],
    path: '/json-to-sql',
  },

  resumeBuilder: {
    title: 'ATS Resume Builder - Free Online Resume Maker with AI',
    description:
      'Build ATS-optimized resumes and CVs with AI-powered suggestions. Professional templates, real-time ATS analysis, keyword optimization. Free, privacy-first resume maker that helps you get hired.',
    keywords: [
      'resume builder',
      'cv builder',
      'ats resume',
      'ats-optimized resume',
      'resume maker',
      'cv maker',
      'online resume builder',
      'free resume builder',
      'resume template',
      'cv template',
      'professional resume',
      'resume analyzer',
      'ats resume builder',
      'best resume builder',
    ],
    path: '/tools/resume',
  },
} as const;

/* ============================================
   SEO LANDING PAGES
============================================ */

export const SEO_LANDING_PAGES = {
  jsonFormatterOnline: {
    title: 'JSON Formatter Online - Free JSON Beautifier & Validator',
    description:
      'Best online JSON formatter. Format, beautify, validate, and minify JSON instantly. Free, fast, and privacy-first. No registration required.',
    keywords: [
      'json formatter online',
      'online json formatter',
      'json beautifier online',
      'format json online free',
    ],
    path: '/json-formatter-online',
    canonicalTool: '/tools/json-formatter',
  },

  freeJSONBeautifier: {
    title: 'Free JSON Beautifier - Prettify JSON Online',
    description:
      'Free JSON beautifier and pretty printer. Make your JSON readable with proper indentation and formatting. No ads, no signup, 100% free.',
    keywords: [
      'free json beautifier',
      'json pretty print',
      'prettify json',
      'json beautify free',
    ],
    path: '/free-json-beautifier',
    canonicalTool: '/tools/json-formatter',
  },

  bestJSONFormatter: {
    title: 'Best JSON Formatter - Top-Rated JSON Tool 2024',
    description:
      'The best JSON formatter online. Fast, accurate, with syntax highlighting and validation. Trusted by developers worldwide.',
    keywords: [
      'best json formatter',
      'top json formatter',
      'best json tool',
      'json formatter 2024',
    ],
    path: '/best-json-formatter',
    canonicalTool: '/tools/json-formatter',
  },

  onlineDiffChecker: {
    title: 'Online Diff Checker - Compare Text & Code Online Free',
    description:
      'Best online diff checker. Compare text, code, JSON, and XML files side-by-side. Find differences instantly with syntax highlighting.',
    keywords: [
      'online diff checker',
      'diff checker online',
      'compare files online',
      'text diff online',
    ],
    path: '/online-diff-checker',
    canonicalTool: '/diffchecker',
  },

  jsonToSQLOnline: {
    title: 'JSON to SQL Converter Online - Free Conversion Tool',
    description:
      'Convert JSON to SQL online for free. Generate INSERT, UPDATE, CREATE TABLE statements from JSON data. Fast, accurate, privacy-first.',
    keywords: [
      'json to sql online',
      'json to sql converter online',
      'convert json to sql online',
      'json sql online',
    ],
    path: '/json-to-sql-converter-online',
    canonicalTool: '/json-to-sql',
  },

  base64EncodeDecode: {
    title: 'Base64 Encode Decode - Free Online Base64 Tool',
    description:
      'Free online Base64 encoder and decoder. Encode and decode Base64 data instantly. Supports text, files, and images. Privacy-first, client-side processing.',
    keywords: [
      'base64 encode decode',
      'base64 encoder decoder',
      'online base64 tool',
      'free base64',
    ],
    path: '/base64-encode-decode',
    canonicalTool: '/encoder',
  },
};

/* ============================================
   BREADCRUMB STRUCTURED DATA
============================================ */

export function generateBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_CONFIG.url}${item.url}`,
    })),
  };
}

/* ============================================
   ORGANIZATION STRUCTURED DATA
============================================ */

export function generateOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    logo: `${SITE_CONFIG.url}/logo.png`,
    description: SITE_CONFIG.description,
    sameAs: [
      'https://github.com/devswifttools',
      'https://twitter.com/devswifttools',
    ],
  };
}

/* ============================================
   SOFTWARE APPLICATION STRUCTURED DATA
============================================ */

export function generateSoftwareAppSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    applicationCategory: 'DeveloperApplication',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    description: SITE_CONFIG.description,
    operatingSystem: 'All',
    permissions: 'browser',
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      ratingCount: '1247',
    },
  };
}

/* ============================================
   WEBSITE STRUCTURED DATA
============================================ */

export function generateWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    description: SITE_CONFIG.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_CONFIG.url}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/* ============================================
   FAQ SCHEMA GENERATOR
============================================ */

export interface FAQItem {
  question: string;
  answer: string;
}

export function generateFAQSchema(faqs: FAQItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

/* ============================================
   TOOL-SPECIFIC SCHEMAS
============================================ */

export function generateToolSchema(tool: {
  name: string;
  description: string;
  url: string;
  category: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.name,
    description: tool.description,
    url: tool.url,
    applicationCategory: tool.category,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    featureList: [
      'Client-side processing',
      'Privacy-first',
      'No registration required',
      'Free forever',
    ],
  };
}
