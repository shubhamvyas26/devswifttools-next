/**
 * Resume Templates Configuration
 * Defines available templates and their defaults
 */

import type { Template, TemplateId, DesignSettings } from '@/types/resume-editor';

/**
 * Default design settings
 */
export const DEFAULT_DESIGN: DesignSettings = {
  fontFamily: 'Inter',
  fontSize: {
    name: 32,
    heading: 18,
    subheading: 14,
    body: 12,
  },
  lineHeight: 1.5,
  sectionSpacing: 24,
  accentColor: '#4F46E5', // Indigo-600
};

/**
 * Available templates
 */
export const TEMPLATES: Record<TemplateId, Template> = {
  professional: {
    id: 'professional',
    name: 'Professional',
    description: 'Clean, ATS-friendly resume template',
    defaultSectionOrder: [
      'profile',
      'summary',
      'experience',
      'education',
      'skills',
      'languages',
      'achievements',
    ],
    defaultDesign: DEFAULT_DESIGN,
  },

  modern: {
    id: 'modern',
    name: 'Modern',
    description: 'Contemporary design with accent colors',
    defaultSectionOrder: [
      'profile',
      'summary',
      'skills',
      'experience',
      'education',
      'achievements',
      'languages',
    ],
    defaultDesign: {
      ...DEFAULT_DESIGN,
      fontFamily: 'Poppins',
      accentColor: '#7C3AED', // Violet-600
    },
  },

  minimal: {
    id: 'minimal',
    name: 'Minimal',
    description: 'Minimalist, typography-focused',
    defaultSectionOrder: [
      'profile',
      'experience',
      'education',
      'skills',
      'summary',
      'languages',
      'achievements',
    ],
    defaultDesign: {
      ...DEFAULT_DESIGN,
      fontFamily: 'Lato',
      fontSize: {
        name: 36,
        heading: 16,
        subheading: 12,
        body: 11,
      },
      sectionSpacing: 20,
      accentColor: '#1F2937', // Gray-800
    },
  },

  creative: {
    id: 'creative',
    name: 'Creative',
    description: 'Bold design for creative professionals',
    defaultSectionOrder: [
      'profile',
      'summary',
      'achievements',
      'experience',
      'skills',
      'education',
      'languages',
    ],
    defaultDesign: {
      ...DEFAULT_DESIGN,
      fontFamily: 'Merriweather',
      fontSize: {
        name: 34,
        heading: 20,
        subheading: 15,
        body: 13,
      },
      accentColor: '#EC4899', // Pink-500
    },
  },

  developer: {
    id: 'developer',
    name: 'Developer',
    description: 'Optimized for software developers',
    defaultSectionOrder: [
      'profile',
      'skills',
      'experience',
      'education',
      'certifications',
      'achievements',
      'languages',
    ],
    defaultDesign: {
      ...DEFAULT_DESIGN,
      fontFamily: 'Roboto',
      accentColor: '#10B981', // Emerald-500
    },
  },
};

/**
 * Get template by ID
 */
export function getTemplate(id: TemplateId): Template {
  return TEMPLATES[id];
}

/**
 * Get all templates
 */
export function getAllTemplates(): Template[] {
  return Object.values(TEMPLATES);
}
