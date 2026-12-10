import { TOOL_GROUPS, SITE_TOOLS, categoryHref } from '@/data/site-tools';
import { loadSubjects } from '@/lib/learn/load';
import { SITE } from '@/components/seo/StructuredData';

// Prerendered at build and copied into static assets by scripts/static-pages.ts, so it never runs the Worker.
export const dynamic = 'force-static';

export function GET() {
  const subjects = loadSubjects();
  const body = [
    '# DevSwiftTools',
    '',
    `> ${SITE_TOOLS.length} free tools that run entirely in your browser (formatters, converters, PDF, image and video tools, calculators, a resume builder) and free lessons on DSA, system design, Go, JavaScript, Node.js and more. Nothing you paste or open is uploaded.`,
    '',
    '## Tools by category',
    '',
    ...TOOL_GROUPS.map((g) => `- [${g.label}](${SITE}${categoryHref(g.id)}): ${g.blurb}`),
    '',
    '## Learn',
    '',
    `- [All subjects](${SITE}/learn)`,
    ...subjects.map((s) => `- [${s.title}](${SITE}${s.href}): ${s.blurb}`),
    '',
    '## About',
    '',
    `- [About](${SITE}/about)`,
    `- [Privacy](${SITE}/privacy)`,
    `- [Documentation](${SITE}/docs)`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
