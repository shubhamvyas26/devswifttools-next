export type TemplateId = 'fresher' | 'experienced' | 'tech' | 'medical' | 'sales' | 'executive' | 'career-change';
export type SectionId = 'contact' | 'summary' | 'experience' | 'internships' | 'volunteering' | 'residency' | 'education'
  | 'projects' | 'research' | 'certifications' | 'licenses' | 'awards' | 'skills'
  | 'achievements' | 'languages' | 'publications' | 'affiliations' | 'interests';
export type Kind = 'contact' | 'paragraph' | 'timeline' | 'education' | 'project' | 'credential' | 'skills' | 'list';
export type YM = { y: number; m: number } | null; // m 1–12
export type End = YM | 'present';
export type Timeline = { title: string; org: string; location: string; start: YM; end: End; bullets: string[] };
export type Education = { degree: string; field: string; school: string; location: string; start: YM; end: End; expected: boolean; grade: string; bullets: string[] };
export type Project = { name: string; subtitle: string; link: string; date: YM; bullets: string[] };
export type Credential = { name: string; issuer: string; date: YM; id: string; expiry: YM };
export type SkillGroup = { label: string; items: string };
export type Contact = { name: string; headline: string; email: string; phone: string; location: string; links: { label: string; url: string }[] };
export type Style = { font: 'sans' | 'serif'; size: 'compact' | 'normal'; paper: 'A4' | 'Letter' };
export type Resume = {
  v: 1; template: TemplateId; style: Style; enabled: SectionId[]; contact: Contact;
  data: { summary?: string; experience?: Timeline[]; internships?: Timeline[]; volunteering?: Timeline[]; residency?: Timeline[];
    education?: Education[]; projects?: Project[]; research?: Project[]; certifications?: Credential[]; licenses?: Credential[];
    awards?: Credential[]; skills?: SkillGroup[]; achievements?: string[]; languages?: string[]; publications?: string[];
    affiliations?: string[]; interests?: string[] };
};
export type Template = { id: TemplateId; name: string; for: string; order: SectionId[]; required: SectionId[]; headings: Partial<Record<SectionId, string>> };

// Print model shared by the PDF layout engine and the Word exporter.
export type Item =
  | { k: 'entry'; title: string; org: string; right: string; sub: string; bullets: string[]; link?: string }
  | { k: 'para'; text: string }
  | { k: 'skill'; label: string; text: string }
  | { k: 'line'; text: string };
export type DocSection = { id: SectionId; heading: string; items: Item[] };
export type Doc = { name: string; headline: string; contact: { text: string; url?: string }[]; sections: DocSection[] };

// Layout output: what the preview and the PDF both draw. Units are pt; y is the baseline from the page top.
export type Face = 'regular' | 'semibold' | 'bold';
export type Run = { x: number; y: number; text: string; face: Face; size: number; spacing?: number; link?: string; sec?: SectionId; role?: 'heading' | 'title' };
export type Rule = { x1: number; x2: number; y: number };
export type Page = { w: number; h: number; runs: Run[]; rules: Rule[] };
