import type { Contact, Kind, Resume, SectionId, Style, Template, TemplateId } from './types.ts';

export const SECTION_KIND: Record<SectionId, Kind> = {
  contact: 'contact', summary: 'paragraph',
  experience: 'timeline', internships: 'timeline', volunteering: 'timeline', residency: 'timeline',
  education: 'education', projects: 'project', research: 'project',
  certifications: 'credential', licenses: 'credential', awards: 'credential', skills: 'skills',
  achievements: 'list', languages: 'list', publications: 'list', affiliations: 'list', interests: 'list',
};

export const DEFAULT_HEADING: Record<SectionId, string> = {
  contact: 'Contact', summary: 'Summary', experience: 'Experience', internships: 'Internships', volunteering: 'Volunteering',
  residency: 'Residency & Fellowship', education: 'Education', projects: 'Projects', research: 'Research',
  certifications: 'Certifications', licenses: 'Licenses & Registration', awards: 'Awards', skills: 'Skills',
  achievements: 'Key Achievements', languages: 'Languages', publications: 'Publications', affiliations: 'Affiliations', interests: 'Interests',
};

// order = required then optional
const T = (id: TemplateId, name: string, forWhom: string, required: SectionId[], optional: SectionId[], headings: Template['headings'] = {}): Template =>
  ({ id, name, for: forWhom, order: [...required, ...optional], required, headings });

export const TEMPLATES: Template[] = [
  T('fresher', 'Fresher / Graduate', 'Students and new graduates',
    ['contact', 'summary', 'education', 'projects', 'skills'],
    ['internships', 'certifications', 'awards', 'volunteering', 'languages'], { summary: 'Objective' }),
  T('experienced', 'Experienced Professional', 'Any field, with work history to lead with',
    ['contact', 'summary', 'experience', 'skills', 'education'],
    ['certifications', 'awards', 'languages', 'volunteering']),
  T('tech', 'Software / Tech', 'Developers, data and IT',
    ['contact', 'summary', 'skills', 'experience', 'projects', 'education'],
    ['certifications', 'publications', 'awards'], { skills: 'Technical Skills' }),
  T('medical', 'Medical / Healthcare', 'Doctors, nurses and allied health',
    ['contact', 'summary', 'licenses', 'experience', 'education', 'certifications'],
    ['residency', 'research', 'publications', 'affiliations', 'languages'],
    { summary: 'Professional Summary', experience: 'Clinical Experience' }),
  T('sales', 'Sales & Business Development', 'Sales and account management',
    ['contact', 'summary', 'achievements', 'experience', 'skills', 'education'],
    ['certifications', 'awards', 'languages']),
  T('executive', 'Manager / Executive', 'Team leads up to C-level',
    ['contact', 'summary', 'skills', 'experience', 'education'],
    ['affiliations', 'certifications', 'awards', 'publications'],
    { summary: 'Executive Summary', skills: 'Core Competencies', experience: 'Leadership Experience', affiliations: 'Board & Affiliations' }),
  T('career-change', 'Career Change', 'Moving into a new field',
    ['contact', 'summary', 'skills', 'projects', 'experience', 'education'],
    ['certifications', 'volunteering'],
    { skills: 'Transferable Skills', projects: 'Relevant Projects' }),
];

export const templateById = (id: TemplateId): Template => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[1];
export const heading = (t: Template, s: SectionId): string => t.headings[s] ?? DEFAULT_HEADING[s];
export const optionalOf = (t: Template): SectionId[] => t.order.filter((s) => !t.required.includes(s));

// A blank entry the editor creates (expected: false, end: 'present') is still blank: only text and dates count.
export const blank = (v: unknown): boolean => {
  if (v == null || typeof v === 'boolean') return true;
  if (typeof v === 'string') return !v.trim();
  if (Array.isArray(v)) return v.every(blank);
  if (typeof v === 'object') return Object.entries(v).every(([k, x]) => (k === 'end' && x === 'present') || blank(x));
  return false; // numbers (dates) count as content
};

export const hasData = (r: Resume, s: SectionId): boolean =>
  s === 'contact' ? !blank({ ...r.contact, links: r.contact.links.map((l) => l.url) }) : !blank(r.data[s]);

export function sectionOrder(r: Resume): SectionId[] {
  const t = templateById(r.template);
  return t.order.filter((s) => t.required.includes(s) || r.enabled.includes(s));
}

export function switchTemplate(r: Resume, to: TemplateId): Resume {
  const add = optionalOf(templateById(to)).filter((s) => hasData(r, s));
  return { ...r, template: to, enabled: [...new Set([...r.enabled, ...add])] };
}

export function emptyResume(paper: Style['paper']): Resume {
  const contact: Contact = { name: '', headline: '', email: '', phone: '', location: '', links: [] };
  return { v: 1, template: 'experienced', style: { font: 'sans', size: 'normal', paper }, enabled: [], contact, data: {} };
}

const LETTER = new Set(['en-us', 'en-ca', 'fr-ca']);
export const defaultPaper = (lang: string): Style['paper'] =>
  LETTER.has(lang.replace(/_/g, '-').toLowerCase()) ? 'Letter' : 'A4';

const cred = (name: string, issuer: string, y: number, m: number, id = '', expiry: { y: number; m: number } | null = null) =>
  ({ name, issuer, date: { y, m }, id, expiry });

export const SAMPLE: Resume = {
  v: 1, template: 'tech', style: { font: 'sans', size: 'normal', paper: 'A4' }, enabled: [],
  contact: {
    name: 'Alex Morgan', headline: 'Senior Software Engineer', email: 'alex.morgan@example.com', phone: '+1 555 010 4477',
    location: 'Austin, TX', links: [{ label: 'GitHub', url: 'github.com/alexmorgan' }, { label: 'LinkedIn', url: 'linkedin.com/in/alexmorgan' }],
  },
  data: {
    summary: 'Software engineer with 8 years of experience building reliable web platforms and data pipelines. Led teams of up to 6 engineers, cut cloud costs and shipped features used by millions of customers.',
    experience: [
      { title: 'Senior Software Engineer', org: 'Northwind Systems', location: 'Austin, TX', start: { y: 2021, m: 3 }, end: 'present', bullets: [
        'Redesigned the order-processing service, cutting p95 latency from 800 ms to 210 ms.',
        'Led a team of 5 engineers migrating a monolith to event-driven services with zero downtime.',
        'Introduced contract testing that reduced production incidents by 40 percent.',
        'Mentored 4 junior engineers, two of whom were promoted within 18 months.',
      ] },
      { title: 'Software Engineer', org: 'Brightlane', location: 'Denver, CO', start: { y: 2017, m: 6 }, end: { y: 2021, m: 2 }, bullets: [
        'Built a React and Node.js dashboard used by 30,000 weekly active users.',
        'Automated deployments with CI pipelines, shrinking release time from 2 hours to 15 minutes.',
      ] },
    ],
    internships: [
      { title: 'Software Engineering Intern', org: 'Cloudpeak', location: 'Remote', start: { y: 2016, m: 6 }, end: { y: 2016, m: 8 }, bullets: ['Built an internal log search tool adopted by 3 teams.'] },
    ],
    volunteering: [
      { title: 'Coding Mentor', org: 'Code for Austin', location: 'Austin, TX', start: { y: 2019, m: 1 }, end: 'present', bullets: ['Teach weekly web development classes to career changers.'] },
    ],
    residency: [
      { title: 'Research Fellow', org: 'Open Systems Lab', location: 'Boston, MA', start: { y: 2015, m: 9 }, end: { y: 2016, m: 5 }, bullets: ['Prototyped a distributed cache evaluated on 10 million requests.'] },
    ],
    education: [
      { degree: 'B.S.', field: 'Computer Science', school: 'University of Texas at Austin', location: 'Austin, TX', start: { y: 2013, m: 8 }, end: { y: 2017, m: 5 }, expected: false, grade: '3.8/4.0', bullets: ['Graduated with honors.'] },
    ],
    projects: [
      { name: 'Queuely', subtitle: 'Open-source job queue in TypeScript', link: 'github.com/alexmorgan/queuely', date: { y: 2022, m: 10 }, bullets: ['Reached 1,200 GitHub stars and 25 contributors.', 'Processes 5,000 jobs per second on a single node.'] },
    ],
    research: [
      { name: 'Adaptive Caching for Edge Services', subtitle: 'Open Systems Lab', link: '', date: { y: 2016, m: 4 }, bullets: ['Reduced cache misses by 18 percent in simulation.'] },
    ],
    certifications: [cred('AWS Certified Solutions Architect', 'Amazon Web Services', 2022, 5, 'SAA-123456', { y: 2025, m: 5 })],
    licenses: [cred('Professional Engineer (PE)', 'State Board of Engineering', 2020, 9, 'PE-48213')],
    awards: [cred('Engineering Excellence Award', 'Northwind Systems', 2023, 12)],
    skills: [
      { label: 'Languages', items: 'TypeScript, Go, Python, SQL' },
      { label: 'Platforms', items: 'AWS, Kubernetes, PostgreSQL, Kafka' },
      { label: 'Practices', items: 'System design, CI/CD, code review, mentoring' },
    ],
    achievements: ['Cut infrastructure spend by 32 percent across 3 product lines.', 'Delivered a payments rewrite 6 weeks ahead of schedule.'],
    languages: ['English (native)', 'Spanish (professional)'],
    publications: ['Morgan, A. "Adaptive Caching for Edge Services." Open Systems Review, 2016.'],
    affiliations: ['Association for Computing Machinery (ACM)', 'Austin Go Meetup, organizer'],
    interests: ['Trail running', 'Chess', 'Open-source maintenance'],
  },
};
