export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Format = 'lesson' | 'book' | 'course' | 'practice' | 'docs' | 'interactive' | 'paper' | 'list';
export type Source = { title: string; url: string; author?: string; licence: string };
export type LessonMeta = { subject: string; slug: string; title: string; summary: string; level: Level; updated: string; source?: Source; href: string };
/** body: markdown without frontmatter and without the leading "# title" line. */
export type Lesson = LessonMeta & { body: string };
/** Published lessons only, in path order. */
export type Module = { id: string; title: string; lessons: LessonMeta[] };
export type Resource = { title: string; url: string; format: Format; level: Level; coverage: string; licence: string; reuse: 'link' | 'adapt'; checked: string };
export type Subject = { id: string; title: string; blurb: string; status: 'lessons' | 'reading-list'; group?: string; modules: Module[]; resources: Resource[]; href: string };
/** subjects has more than one entry only for the language stop. */
export type Stop = { id: string; title: string; subjects: string[] };

export const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
export const FORMATS: Format[] = ['lesson', 'book', 'course', 'practice', 'docs', 'interactive', 'paper', 'list'];
