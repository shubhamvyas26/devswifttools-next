export type Kind = 'problem' | 'design' | 'concept';
export type Lang = 'py' | 'java' | 'cpp' | 'js' | 'go';
export const LANGS: Lang[] = ['py', 'java', 'cpp', 'js', 'go'];
export interface Step { line: number; depth: number; vars: Record<string, unknown>; changed: string[]; ret?: unknown }
export interface ViewSpec { kind: 'value' | 'array' | 'rows' | 'map' | 'set'; var: string; pointers?: string[]; col?: string; upto?: string; focus?: string; label?: string }
export interface StepsSpec { lines: Record<string, string>; moments?: Record<string, string>; view: ViewSpec[] }
