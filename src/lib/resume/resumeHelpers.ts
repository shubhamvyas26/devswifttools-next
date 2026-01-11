/**
 * Resume Builder - Helper Utilities
 * Functions for creating default data and managing resume sections
 */

import type {
  Resume,
  ResumeSection,
  PersonalInfo,
  ExperienceItem,
  EducationItem,
  ProjectItem,
  CertificationItem,
  LanguageItem,
  SkillCategory,
} from '@/types/resume';

/**
 * Generate unique ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create default personal info
 */
export function createDefaultPersonalInfo(): PersonalInfo {
  return {
    fullName: 'John Doe',
    email: 'john.doe@example.com',
    phone: '+1 (555) 123-4567',
    location: 'San Francisco, CA',
    website: '',
    linkedin: '',
    github: '',
  };
}

/**
 * Create default experience item
 */
export function createDefaultExperience(): ExperienceItem {
  return {
    id: generateId(),
    company: 'Company Name',
    position: 'Job Title',
    location: 'City, State',
    startDate: '2023-01',
    endDate: '2024-01',
    current: false,
    description: [
      'Describe your key responsibilities and achievements',
      'Use action verbs and quantify results when possible',
    ],
  };
}

/**
 * Create default education item
 */
export function createDefaultEducation(): EducationItem {
  return {
    id: generateId(),
    institution: 'University Name',
    degree: 'Bachelor of Science',
    field: 'Computer Science',
    location: 'City, State',
    startDate: '2019-09',
    endDate: '2023-05',
    gpa: '',
    description: [],
  };
}

/**
 * Create default project item
 */
export function createDefaultProject(): ProjectItem {
  return {
    id: generateId(),
    name: 'Project Name',
    description: 'Brief description of the project and your role',
    technologies: ['React', 'TypeScript', 'Node.js'],
    url: '',
    highlights: [
      'Key achievement or feature implemented',
      'Impact or results achieved',
    ],
  };
}

/**
 * Create default certification item
 */
export function createDefaultCertification(): CertificationItem {
  return {
    id: generateId(),
    name: 'Certification Name',
    issuer: 'Issuing Organization',
    date: '2024-01',
    url: '',
  };
}

/**
 * Create default language item
 */
export function createDefaultLanguage(): LanguageItem {
  return {
    id: generateId(),
    language: 'English',
    proficiency: 'Native',
  };
}

/**
 * Create default skill category
 */
export function createDefaultSkillCategory(): SkillCategory {
  return {
    id: generateId(),
    category: 'Programming Languages',
    skills: ['JavaScript', 'TypeScript', 'Python'],
  };
}

/**
 * Create a new resume section
 */
export function createResumeSection(
  type: ResumeSection['type'],
  order: number
): ResumeSection {
  const sectionTitles: Record<ResumeSection['type'], string> = {
    personal: 'Personal Information',
    summary: 'Professional Summary',
    experience: 'Work Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    certifications: 'Certifications',
    languages: 'Languages',
    custom: 'Custom Section',
  };

  let defaultData: any = null;

  switch (type) {
    case 'experience':
      defaultData = [createDefaultExperience()];
      break;
    case 'education':
      defaultData = [createDefaultEducation()];
      break;
    case 'projects':
      defaultData = [createDefaultProject()];
      break;
    case 'certifications':
      defaultData = [createDefaultCertification()];
      break;
    case 'languages':
      defaultData = [createDefaultLanguage()];
      break;
    case 'skills':
      defaultData = [createDefaultSkillCategory()];
      break;
    case 'custom':
      defaultData = { content: 'Enter custom content here...' };
      break;
    default:
      defaultData = null;
  }

  return {
    id: generateId(),
    type,
    title: sectionTitles[type],
    visible: true,
    order,
    data: defaultData,
  };
}

/**
 * Create a new blank resume
 */
export function createBlankResume(name: string = 'My Resume'): Resume {
  const now = new Date().toISOString();

  return {
    id: generateId(),
    name,
    template: 'professional',
    personal: createDefaultPersonalInfo(),
    summary:
      'Experienced professional with a proven track record of delivering high-quality results. Seeking opportunities to leverage my skills and contribute to organizational success.',
    sections: [
      createResumeSection('experience', 0),
      createResumeSection('education', 1),
      createResumeSection('skills', 2),
    ],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Export resume as JSON
 */
export function exportResumeAsJSON(resume: Resume): string {
  return JSON.stringify(resume, null, 2);
}

/**
 * Import resume from JSON
 */
export function importResumeFromJSON(jsonString: string): Resume | null {
  try {
    const resume = JSON.parse(jsonString) as Resume;
    // Validate basic structure
    if (!resume.id || !resume.personal || !resume.sections) {
      return null;
    }
    return resume;
  } catch (error) {
    console.error('Failed to import resume:', error);
    return null;
  }
}

/**
 * Get available section types that haven't been added yet
 */
export function getAvailableSectionTypes(
  existingSections: ResumeSection[]
): ResumeSection['type'][] {
  const allTypes: ResumeSection['type'][] = [
    'experience',
    'education',
    'skills',
    'projects',
    'certifications',
    'languages',
    'custom',
  ];

  const existingTypes = new Set(existingSections.map((s) => s.type));

  // Allow multiple custom sections
  return allTypes.filter((type) => type === 'custom' || !existingTypes.has(type));
}
