/**
 * Section Configuration & Metadata
 * Defines all available sections and their defaults
 */

import type {
  SectionMetadata,
  SectionType,
  ProfileData,
  SummaryData,
  ExperienceEntry,
  SkillEntry,
  EducationEntry,
  LanguageEntry,
  AchievementEntry,
  CustomEntry,
  TrainingEntry,
  StrengthEntry,
  VolunteeringEntry,
  ExpertiseEntry,
  InterestEntry,
  CertificationEntry,
  AwardEntry,
} from '@/types/resume-editor';

/**
 * Generate unique ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Default data factories
 */
export const defaultDataFactories = {
  profile: (): ProfileData => ({
    name: 'John Doe',
    phone: '+1 (555) 123-4567',
    email: 'john.doe@example.com',
    location: 'San Francisco, CA',
  }),

  summary: (): SummaryData => ({
    description: 'Experienced professional with expertise in...',
  }),

  experience: (): ExperienceEntry[] => [
    {
      id: generateId(),
      title: 'Senior Software Engineer',
      subtitle: 'Company Name',
      date: '2022 - Present',
      location: 'San Francisco, CA',
      pointers: [
        'Led development of microservices architecture',
        'Reduced API response time by 40%',
        'Mentored team of 5 junior developers',
      ],
    },
  ],

  skills: (): SkillEntry[] => [
    { id: generateId(), name: 'JavaScript', category: 'Languages' },
    { id: generateId(), name: 'TypeScript', category: 'Languages' },
    { id: generateId(), name: 'React', category: 'Frameworks' },
    { id: generateId(), name: 'Node.js', category: 'Backend' },
  ],

  education: (): EducationEntry[] => [
    {
      id: generateId(),
      university: 'University of California',
      date: '2018 - 2022',
      college: 'School of Engineering',
      course: 'Bachelor of Science in Computer Science',
      location: 'Berkeley, CA',
    },
  ],

  languages: (): LanguageEntry[] => [
    { id: generateId(), language: 'English', proficiency: 'Native', proficiencyScore: 100 },
    { id: generateId(), language: 'Spanish', proficiency: 'Professional', proficiencyScore: 80 },
  ],

  achievements: (): AchievementEntry[] => [
    {
      id: generateId(),
      icon: '🏆',
      title: 'Employee of the Year',
      description: 'Recognized for outstanding contributions to the team',
    },
  ],

  custom: (): CustomEntry[] => [
    {
      id: generateId(),
      title: 'Custom Section',
      description: 'Add your custom content here',
      date: '2024',
    },
  ],

  training: (): TrainingEntry[] => [
    {
      id: generateId(),
      title: 'AWS Certified Solutions Architect',
      description: 'Completed comprehensive training on AWS cloud services',
      date: '2023',
    },
  ],

  strengths: (): StrengthEntry[] => [
    {
      id: generateId(),
      title: 'Leadership',
      icon: '👑',
      description: 'Strong ability to lead and motivate teams',
    },
  ],

  volunteering: (): VolunteeringEntry[] => [
    {
      id: generateId(),
      title: 'Volunteer Developer',
      subtitle: 'Non-Profit Organization',
      date: '2023',
      description: 'Built website for local charity organization',
    },
  ],

  expertise: (): ExpertiseEntry[] => [
    { id: generateId(), title: 'React & Next.js', progress: 90 },
    { id: generateId(), title: 'TypeScript', progress: 85 },
  ],

  interests: (): InterestEntry[] => [
    {
      id: generateId(),
      title: 'Open Source',
      description: 'Contributing to community projects',
      icon: '💻',
    },
  ],

  certifications: (): CertificationEntry[] => [
    {
      id: generateId(),
      title: 'AWS Certified Developer',
      description: 'Associate level certification',
      date: '2023',
      issuer: 'Amazon Web Services',
    },
  ],

  awards: (): AwardEntry[] => [
    {
      id: generateId(),
      title: 'Best Innovation Award',
      icon: '🌟',
      description: 'For developing groundbreaking AI solution',
      date: '2023',
    },
  ],
};

/**
 * Section Metadata Configuration
 */
export const SECTION_METADATA: Record<SectionType, SectionMetadata> = {
  // ========== DEFAULT SECTIONS ==========
  profile: {
    type: 'profile',
    name: 'Profile',
    description: 'Personal contact information and photo',
    icon: 'User',
    category: 'default',
    defaultConfig: {
      showTitle: false,
      showIcons: true,
      layout: 'row',
    },
    defaultData: defaultDataFactories.profile(),
  },

  summary: {
    type: 'summary',
    name: 'Summary',
    description: 'Professional summary or objective',
    icon: 'FileText',
    category: 'default',
    defaultConfig: {
      showTitle: true,
      layout: 'column',
    },
    defaultData: defaultDataFactories.summary(),
  },

  experience: {
    type: 'experience',
    name: 'Experience',
    description: 'Work history and achievements',
    icon: 'Briefcase',
    category: 'default',
    defaultConfig: {
      showTitle: true,
      showSubtitle: true,
      showDate: true,
      showLocation: true,
      layout: 'column',
      columns: 2,
    },
    defaultData: defaultDataFactories.experience(),
  },

  skills: {
    type: 'skills',
    name: 'Skills',
    description: 'Technical and soft skills',
    icon: 'Zap',
    category: 'default',
    defaultConfig: {
      showTitle: true,
      layout: 'flex-wrap',
    },
    defaultData: defaultDataFactories.skills(),
  },

  education: {
    type: 'education',
    name: 'Education',
    description: 'Academic background',
    icon: 'GraduationCap',
    category: 'default',
    defaultConfig: {
      showTitle: true,
      showDate: true,
      showLocation: true,
      layout: 'grid',
      columns: 2,
    },
    defaultData: defaultDataFactories.education(),
  },

  languages: {
    type: 'languages',
    name: 'Languages',
    description: 'Language proficiency',
    icon: 'Globe',
    category: 'default',
    defaultConfig: {
      showTitle: true,
      layout: 'grid',
      columns: 2,
    },
    defaultData: defaultDataFactories.languages(),
  },

  achievements: {
    type: 'achievements',
    name: 'Key Achievements',
    description: 'Notable accomplishments',
    icon: 'Trophy',
    category: 'default',
    defaultConfig: {
      showTitle: true,
      showIcons: true,
      layout: 'grid',
      columns: 2,
    },
    defaultData: defaultDataFactories.achievements(),
  },

  // ========== EXTRA SECTIONS ==========
  custom: {
    type: 'custom',
    name: 'Custom Section',
    description: 'Add your own content',
    icon: 'Plus',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      showDate: true,
      showIcons: true,
      layout: 'grid',
    },
    defaultData: defaultDataFactories.custom(),
  },

  training: {
    type: 'training',
    name: 'Training / Courses',
    description: 'Professional development',
    icon: 'BookOpen',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      layout: 'grid',
    },
    defaultData: defaultDataFactories.training(),
  },

  strengths: {
    type: 'strengths',
    name: 'Strengths',
    description: 'Core competencies',
    icon: 'Target',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      showIcons: true,
      layout: 'column',
    },
    defaultData: defaultDataFactories.strengths(),
  },

  volunteering: {
    type: 'volunteering',
    name: 'Volunteering',
    description: 'Community service and volunteer work',
    icon: 'Heart',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      showSubtitle: true,
      showDate: true,
      layout: 'grid',
    },
    defaultData: defaultDataFactories.volunteering(),
  },

  expertise: {
    type: 'expertise',
    name: 'Expertise',
    description: 'Skills with proficiency levels',
    icon: 'BarChart',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      layout: 'column',
    },
    defaultData: defaultDataFactories.expertise(),
  },

  interests: {
    type: 'interests',
    name: 'Interests',
    description: 'Hobbies and personal interests',
    icon: 'Sparkles',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      showIcons: true,
      layout: 'column',
    },
    defaultData: defaultDataFactories.interests(),
  },

  certifications: {
    type: 'certifications',
    name: 'Certifications',
    description: 'Professional certifications',
    icon: 'Award',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      layout: 'grid',
    },
    defaultData: defaultDataFactories.certifications(),
  },

  awards: {
    type: 'awards',
    name: 'Awards',
    description: 'Recognition and honors',
    icon: 'Medal',
    category: 'extra',
    defaultConfig: {
      showTitle: true,
      showIcons: true,
      layout: 'column',
    },
    defaultData: defaultDataFactories.awards(),
  },
};

/**
 * Get default sections for a new resume
 */
export function getDefaultSections(): SectionType[] {
  return ['profile', 'summary', 'experience', 'education', 'skills', 'languages', 'achievements'];
}

/**
 * Get extra sections (addable)
 */
export function getExtraSections(): SectionType[] {
  return Object.keys(SECTION_METADATA).filter(
    (key) => SECTION_METADATA[key as SectionType].category === 'extra'
  ) as SectionType[];
}
