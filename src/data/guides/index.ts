/** Guides for registry tools, one file per module, in a compact tuple form: [intro, steps, good for, FAQs]. */
import type { ToolGuide } from '../tool-guides.ts';
import { DEV } from './dev.ts';
import { CORE } from './core.ts';
import { DESIGN } from './design.ts';
import { MEDIA } from './media.ts';
import { PDF } from './pdf.ts';
import { AV } from './av.ts';
import { EVERYDAY } from './everyday.ts';
import { ALIASES } from './aliases.ts';
import { MORE } from './more.ts';

export type G = [intro: string, steps: string[], goodFor: string[], faqs: [q: string, a: string][]];

const ALL: Record<string, G> = { ...CORE, ...DEV, ...DESIGN, ...MEDIA, ...PDF, ...AV, ...EVERYDAY, ...ALIASES, ...MORE };

export const MODULE_GUIDES: Record<string, ToolGuide> = Object.fromEntries(
  Object.entries(ALL).map(([slug, [intro, steps, goodFor, faqs]]) => [`/tools/${slug}`, { intro, steps, goodFor, faqs: faqs.map(([q, a]) => ({ q, a })) }]),
);
