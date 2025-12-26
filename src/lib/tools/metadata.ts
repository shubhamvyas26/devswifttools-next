/**
 * Tool Metadata
 * Centralized list of all developer tools
 */

export interface ToolMeta {
  id: string;
  name: string;
  description: string;
  href: string;
  category: 'converter' | 'generator' | 'formatter' | 'utility';
}

export const toolsList: ToolMeta[] = [
  // Converters
  {
    id: 'json-to-sql',
    name: 'JSON to SQL',
    description: 'Convert JSON data to SQL INSERT statements',
    href: '/tools/json-to-sql',
    category: 'converter',
  },
  {
    id: 'json-to-csv',
    name: 'JSON to CSV',
    description: 'Convert JSON arrays to CSV format',
    href: '/tools/json-to-csv',
    category: 'converter',
  },
  {
    id: 'markdown-to-html',
    name: 'Markdown to HTML',
    description: 'Convert Markdown to HTML',
    href: '/tools/markdown-to-html',
    category: 'converter',
  },
  {
    id: 'base64-to-image',
    name: 'Base64 to Image',
    description: 'Decode Base64 strings to images',
    href: '/tools/base64-to-image',
    category: 'converter',
  },
  
  // Generators
  {
    id: 'uuid-generator',
    name: 'UUID Generator',
    description: 'Generate UUID/GUID identifiers',
    href: '/tools/uuid-generator',
    category: 'generator',
  },
  {
    id: 'password-generator',
    name: 'Password Generator',
    description: 'Generate secure random passwords',
    href: '/tools/password-generator',
    category: 'generator',
  },
  {
    id: 'mock-data-generator',
    name: 'Mock Data Generator',
    description: 'Generate realistic mock data for testing',
    href: '/tools/mock-data-generator',
    category: 'generator',
  },
  
  // Utilities
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    description: 'Convert between different units of measurement',
    href: '/tools/unit-converter',
    category: 'utility',
  },
];

export function getToolByHref(href: string): ToolMeta | undefined {
  return toolsList.find(tool => tool.href === href);
}

export function getToolsByCategory(category: ToolMeta['category']): ToolMeta[] {
  return toolsList.filter(tool => tool.category === category);
}
