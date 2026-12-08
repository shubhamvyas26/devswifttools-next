/**
 * Every registry-driven tool, by module. Server-side and the self-check import this; the browser uses loaders.ts,
 * so a tool page downloads only its own module. Modules keep heavy libraries behind `await import()` inside run(),
 * which keeps this file importable in Node and at build time.
 */
import { isFileTool, type AnyTool } from './types.ts';
import { TABLE_ACCEPT } from '../table/io.ts';
import { MICRO } from './micro.ts';
import { TOOLS as DEV } from './dev.ts';
import { TOOLS as REF } from './ref.ts';
import { TOOLS as NET } from './net.ts';
import { TOOLS as CRYPTO } from './crypto.ts';
import { TOOLS as DESIGN } from './design.ts';
import { TOOLS as DATA } from './data.ts';
import { TOOLS as IMAGE } from './image.ts';
import { TOOLS as FILES } from './files.ts';
import { TOOLS as PDF } from './pdf.ts';
import { TOOLS as MEDIA } from './media.ts';
import { TOOLS as EVERYDAY } from './everyday.ts';

export const MODULES: Record<string, Record<string, AnyTool>> = {
  core: MICRO,
  dev: DEV,
  ref: REF,
  net: NET,
  crypto: CRYPTO,
  design: DESIGN,
  data: DATA,
  image: IMAGE,
  files: FILES,
  pdf: PDF,
  media: MEDIA,
  everyday: EVERYDAY,
};

export const MODULE_OF: Record<string, string> = Object.fromEntries(
  Object.entries(MODULES).flatMap(([mod, tools]) => Object.keys(tools).map((slug) => [slug, mod])),
);

/** [slug, accept] for every tool that opens files: file tools by their own accept, table tools by TABLE_ACCEPT. */
export const FILE_ACCEPT: [string, string][] = Object.values(MODULES).flatMap((tools) =>
  Object.entries(tools).flatMap(([slug, t]): [string, string][] => (isFileTool(t) ? [[slug, t.accept]] : (t as { table?: boolean }).table ? [[slug, TABLE_ACCEPT]] : [])),
);
