import type { Metadata } from 'next';
import { SITE_TOOLS } from '@/data/site-tools';
import { SITE_CONFIG, generateToolMetadata, generateToolSchema, generateFAQSchema } from './metadata';
import { TOOL_GUIDES, LOCAL } from '@/data/tool-guides';

/** Per-route SEO for a tool page, derived from the catalogue so every tool gets its own title, description and canonical. */
function tool(href: string) {
  const t = SITE_TOOLS.find((x) => x.href === href);
  if (!t) throw new Error(`No catalogue entry for ${href}`);
  return t;
}

const plain = (name: string) => name.replace(/→/g, 'to').replace(/\s+/g, ' ');

export function toolPageMetadata(href: string): Metadata {
  const t = tool(href);
  const meta = generateToolMetadata({
    title: `${plain(t.name)}: Free Online Tool`,
    description: `${t.desc} Free, no sign-up, and it runs in your browser, so nothing you paste is uploaded.`,
    keywords: t.hay.split(' '),
    path: href,
  });
  // The helper already appends the site name; absolute stops the root layout's template adding it twice.
  return { ...meta, title: { absolute: meta.title as string } };
}

export function ToolJsonLd({ href }: { href: string }) {
  const t = tool(href);
  const schema = generateToolSchema({
    name: plain(t.name),
    description: t.desc,
    url: `${SITE_CONFIG.url}${href}`,
    category: 'DeveloperApplication',
  });
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />;
}

/** Visible guide under the tool: what it does, how to use it, and FAQs (with matching FAQPage JSON-LD). */
export function ToolGuide({ href }: { href: string }) {
  const t = tool(href);
  const found = TOOL_GUIDES[href];
  if (!found) return null;
  // every tool runs locally, so every guide answers the privacy question; modules don't repeat it
  const g = found.faqs.some((f) => /private|server|upload/i.test(f.q)) ? found : { ...found, faqs: [...found.faqs, { q: 'Is my data private?', a: LOCAL }] };
  const faq = generateFAQSchema(g.faqs.map((f) => ({ question: f.q, answer: f.a })));
  return (
    <section className="tool-guide" aria-labelledby="guide-h">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />
      <div className="doc-row">
        <h2 id="guide-h">About the {plain(t.name)}</h2>
        <p className="doc-lede">{g.intro}</p>
      </div>
      <div className="doc-row">
        <h3>How to use it</h3>
        <ol className="doc-steps">{g.steps.map((x) => <li key={x}>{x}</li>)}</ol>
      </div>
      <div className="doc-row">
        <h3>Good for</h3>
        <ul className="doc-good">{g.goodFor.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
      <div className="doc-row">
        <h3>Questions</h3>
        <div className="faq">
        {g.faqs.map((f) => (
          <details key={f.q}>
            <summary><h4>{f.q}</h4></summary>
            <p>{f.a}</p>
          </details>
        ))}
        </div>
      </div>
    </section>
  );
}
