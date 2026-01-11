/**
 * Resume Builder - Comprehensive Type Definitions
 * Data-driven, config-based section system
 */

// ============================================
// SECTION TYPES
// ============================================

export type SectionType =
  // Default sections (always present initially)
  | 'profile'
  | 'summary'
  | 'experience'
  | 'skills'
  | 'education'
  | 'languages'
  | 'achievements'
  // Extra sections (optional/addable)
  | 'custom'
  | 'training'
  | 'strengths'
  | 'volunteering'
  | 'expertise'
  | 'interests'
  | 'certifications'
  | 'awards';

// ============================================
// LAYOUT TYPES
// ============================================

export type SectionLayout = 'row' | 'grid' | 'column' | 'flex-wrap';

// ============================================
// SECTION DATA STRUCTURES
// ============================================

export interface ProfileData {
  name: string;
  phone: string;
  email: string;
  location: string;
  photo?: string;
  dateOfBirth?: string;
  nationality?: string;
  gender?: string;
  linkedin?: string;
  github?: string;
  website?: string;
}

export interface SummaryData {
  description: string;
}

export interface ExperienceEntry {
  id: string;
  title: string;
  subtitle: string; // Company name
  date: string;
  location: string;
  pointers: string[]; // Bullet points
}

export interface SkillEntry {
  id: string;
  name: string;
  category?: string;
}

export interface EducationEntry {
  id: string;
  university: string;
  date: string;
  college?: string;
  course: string;
  location: string;
  gpa?: string;
}

export interface LanguageEntry {
  id: string;
  language: string;
  proficiency: 'Native' | 'Fluent' | 'Professional' | 'Intermediate' | 'Basic';
  proficiencyScore?: number; // 0-100
}

export interface AchievementEntry {
  id: string;
  icon?: string;
  title: string;
  description: string;
}

export interface CustomEntry {
  id: string;
  title: string;
  description: string;
  date?: string;
  icon?: string;
}

export interface TrainingEntry {
  id: string;
  title: string;
  description: string;
  date?: string;
}

export interface StrengthEntry {
  id: string;
  title: string;
  icon?: string;
  description: string;
}

export interface VolunteeringEntry {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  description: string;
}

export interface ExpertiseEntry {
  id: string;
  title: string;
  progress: number; // 0-100
}

export interface InterestEntry {
  id: string;
  title: string;
  description: string;
  icon?: string;
}

export interface CertificationEntry {
  id: string;
  title: string;
  description: string;
  date?: string;
  issuer?: string;
}

export interface AwardEntry {
  id: string;
  title: string;
  icon?: string;
  description: string;
  date?: string;
}

// ============================================
// SECTION CONFIGURATION
// ============================================

export interface SectionConfig {
  // Visibility toggles
  showTitle?: boolean;
  showSubtitle?: boolean;
  showDate?: boolean;
  showLocation?: boolean;
  showIcons?: boolean;

  // Layout
  layout?: SectionLayout;
  columns?: number; // For grid layouts

  // Styling
  titleSize?: 'sm' | 'md' | 'lg';
  spacing?: 'compact' | 'normal' | 'relaxed';
}

// ============================================
// RESUME SECTION
// ============================================

export interface ResumeSection {
  id: string;
  type: SectionType;
  title: string;
  visible: boolean;
  order: number;
  page: number; // Which page this section is on (1-indexed)
  config: SectionConfig;
  data: any; // Typed based on section type
}

// ============================================
// DESIGN & STYLE
// ============================================

export interface DesignSettings {
  fontFamily: 'Inter' | 'Roboto' | 'Poppins' | 'Lato' | 'Merriweather';
  fontSize: {
    name: number;
    heading: number;
    subheading: number;
    body: number;
  };
  lineHeight: number;
  sectionSpacing: number;
  accentColor: string;
}

// ============================================
// TEMPLATE
// ============================================

export type TemplateId = 'professional' | 'modern' | 'minimal' | 'creative' | 'developer';

export interface Template {
  id: TemplateId;
  name: string;
  description: string;
  defaultSectionOrder: SectionType[];
  defaultDesign: DesignSettings;
}

// ============================================
// RESUME
// ============================================

export interface Resume {
  id: string;
  name: string;
  template: TemplateId;
  design: DesignSettings;
  sections: ResumeSection[];
  createdAt: string;
  updatedAt: string;
}

// ============================================
// EDITOR STATE
// ============================================

export interface EditorState {
  currentResume: Resume | null;
  history: Resume[];
  historyIndex: number;
  selectedSectionId: string | null;

  // Actions
  undo: () => void;
  redo: () => void;
  addSection: (type: SectionType) => void;
  updateSection: (sectionId: string, updates: Partial<ResumeSection>) => void;
  deleteSection: (sectionId: string) => void;
  reorderSections: (sections: ResumeSection[]) => void;
  changeTemplate: (templateId: TemplateId) => void;
  updateDesign: (design: Partial<DesignSettings>) => void;
  setSelectedSection: (sectionId: string | null) => void;
  saveToHistory: () => void;
}

// ============================================
// SECTION METADATA
// ============================================

export interface SectionMetadata {
  type: SectionType;
  name: string;
  description: string;
  icon: string;
  category: 'default' | 'extra';
  defaultConfig: SectionConfig;
  defaultData: any;
}
