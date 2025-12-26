import { schemaFields, type SchemaField } from '@/data/schemaFields';

/**
 * Recursively generates mock data from a JSON schema by replacing placeholder tokens
 * with sample values from schemaFields.
 *
 * @param schema - The JSON schema object containing placeholder tokens
 * @returns A new object with all placeholders replaced by sample values
 */
export function generateFromSchema(schema: any): any {
  // Handle null/undefined
  if (schema === null || schema === undefined) {
    return schema;
  }

  // Handle primitive types (number, boolean)
  if (typeof schema === 'number' || typeof schema === 'boolean') {
    return schema;
  }

  // Handle strings - check for placeholder tokens
  if (typeof schema === 'string') {
    return replacePlaceholders(schema);
  }

  // Handle arrays
  if (Array.isArray(schema)) {
    return schema.map(item => generateFromSchema(item));
  }

  // Handle objects
  if (typeof schema === 'object') {
    const result: any = {};
    for (const key in schema) {
      if (schema.hasOwnProperty(key)) {
        result[key] = generateFromSchema(schema[key]);
      }
    }
    return result;
  }

  return schema;
}

/**
 * Replaces placeholder tokens in a string with sample values.
 * Supports both single token replacement and multiple tokens in one string.
 *
 * @param text - String that may contain {{placeholder}} tokens
 * @returns String with all tokens replaced by sample values
 */
function replacePlaceholders(text: string): string {
  // Pattern to match {{token}} placeholders
  const placeholderPattern = /\{\{([^}]+)\}\}/g;

  return text.replace(placeholderPattern, (match, token) => {
    // Find the field by matching the token
    const field = schemaFields.find(f =>
      f.token === match || f.key === token.trim()
    );

    if (field) {
      return field.sample;
    }

    // If no match found, return original token
    return match;
  });
}

/**
 * Validates if a JSON string is valid
 */
export function isValidJSON(jsonString: string): boolean {
  try {
    JSON.parse(jsonString);
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates multiple instances of mock data from a schema
 *
 * @param schema - The JSON schema object
 * @param count - Number of instances to generate
 * @returns Array of generated objects
 */
export function generateMultiple(schema: any, count: number): any[] {
  const results: any[] = [];
  for (let i = 0; i < count; i++) {
    results.push(generateFromSchema(schema));
  }
  return results;
}
