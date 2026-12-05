/** Browser-side: one chunk per tool module. Keys must match MODULES in registry.ts (the self-check enforces it). */
import type { AnyTool } from './types.ts';

type Load = () => Promise<Record<string, AnyTool>>;
export const LOADERS: Record<string, Load> = {
  core: () => import('./micro.ts').then((m) => m.MICRO),
  dev: () => import('./dev.ts').then((m) => m.TOOLS),
  net: () => import('./net.ts').then((m) => m.TOOLS),
  crypto: () => import('./crypto.ts').then((m) => m.TOOLS),
  ref: () => import('./ref.ts').then((m) => m.TOOLS),
  design: () => import('./design.ts').then((m) => m.TOOLS),
  data: () => import('./data.ts').then((m) => m.TOOLS),
  image: () => import('./image.ts').then((m) => m.TOOLS),
  files: () => import('./files.ts').then((m) => m.TOOLS),
  pdf: () => import('./pdf.ts').then((m) => m.TOOLS),
  media: () => import('./media.ts').then((m) => m.TOOLS),
  everyday: () => import('./everyday.ts').then((m) => m.TOOLS),
};
