export type Kind = 'problem' | 'design' | 'concept';
export type Lang = 'py' | 'java' | 'cpp' | 'js' | 'go';
export const LANGS: Lang[] = ['py', 'java', 'cpp', 'js', 'go'];
export interface Step { line: number; depth: number; vars: Record<string, unknown>; changed: string[]; ret?: unknown }
export interface ViewSpec { kind: 'value' | 'array' | 'rows' | 'map' | 'set'; var: string; pointers?: string[]; col?: string; upto?: string; focus?: string; label?: string }
export interface StepsSpec { lines: Record<string, string>; moments?: Record<string, string>; view: ViewSpec[] }
export interface Question { q: string; options: string[]; answer: number; why: string }
export interface Trace { approach: string; call: string; args: unknown[]; steps: Step[] }
export interface Approach { id: string; code: Record<Lang, string>; trace?: Trace & { say: string[] }; view?: ViewSpec[] }
export interface Article { section: string; slug: string; href: string; title: string; description: string; kind: Kind; difficulty?: 'Easy' | 'Medium' | 'Hard'; pattern?: string; updated: string; replaces: string[]; hints: string[]; body: string; quiz: Question[]; approaches: Record<string, Approach>; diagrams: Record<string, { light: string; dark: string }> }
export interface Stop { id: string; title: string; articles: string[] }
export interface Section { id: string; title: string; blurb: string; stops: Stop[]; articles: Record<string, Article> }
export interface Prep { sections: Section[]; redirects: { source: string; destination: string; permanent: true }[]; errors: string[] }
