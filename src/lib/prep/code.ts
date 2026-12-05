import type { Lang } from './types.ts';

export function shownCode(text: string, lang: Lang): string {
  const marker = lang === 'py' ? '# --- tests ---' : '// --- tests ---';
  const lines = text.split('\n');
  const at = lines.indexOf(marker);
  return (at < 0 ? text : lines.slice(0, at).join('\n')).trimEnd();
}
