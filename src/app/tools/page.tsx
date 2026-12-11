import { SECTIONS, TOOL_GROUPS, SITE_TOOLS, categoryHref } from '@/data/site-tools';
import { ROUTES } from '@/data/paste-routes';
import { generateToolMetadata } from '@/lib/seo/metadata';
import { Catalogue, toolsOf } from '@/components/tools/Catalogue';

const ALL = SITE_TOOLS.filter((t) => !t.alias);

export function generateMetadata() {
  const meta = generateToolMetadata({
    title: `All ${ALL.length} Developer and Everyday Tools: Free, Private`,
    description: `Every DevSwiftTools tool in one place: formatters, converters, PDF, image, audio and text tools. ${ALL.length} tools, all running in your browser, so nothing is uploaded.`,
    keywords: ['developer tools', 'online tools', 'pdf tools', 'image tools', 'json formatter'],
    path: '/tools',
  });
  return { ...meta, title: { absolute: meta.title as string } };
}

// The tools landing page: the flagship up top, studios beside it, the most used, then every group by section.
export default function ToolsIndex() {
  const featured = toolsOf(['/tools/json-formatter'])[0];
  const studios = SITE_TOOLS.filter((t) => /studio/i.test(t.name)); // PDF Studio is catalogued as an alias of the editor, but it is the PDF hub
  const groups = SECTIONS.flatMap((s) => TOOL_GROUPS.filter((g) => g.section === s.id).map((g) => ({
    id: g.id, label: g.label, href: categoryHref(g.id), tools: ALL.filter((t) => t.groupId === g.id),
  })));
  return (
    <Catalogue
      title="All tools"
      blurb="Formatters, converters and generators for code, plus PDF, image, audio and text tools."
      count={ALL.length}
      featured={featured}
      also={studios}
      popular={toolsOf(ROUTES.popular.map((s) => `/tools/${s}`)).filter((t) => t !== featured)}
      groups={groups}
      names
    />
  );
}
