import React from 'react';
import Link from 'next/link';
import { ToolDefinition } from '@/data/tools.registry';
import { CodeExample } from './CodeExample';

interface ToolDocSectionProps {
  tool: ToolDefinition;
}

/** One tool's reference: what it does, then features, uses, options, examples and limits as hairline rows. */
export const ToolDocSection: React.FC<ToolDocSectionProps> = ({ tool }) => (
  <section id={tool.id} aria-labelledby={`${tool.id}-h`}>
    <h3 id={`${tool.id}-h`} style={{ fontSize: 24, letterSpacing: '-.025em', marginTop: 56 }}>
      {tool.name}
      {tool.badge && <span className="pill" style={{ marginLeft: 10, verticalAlign: 3 }}>{tool.badge}</span>}
    </h3>
    <p>{tool.longDescription || tool.description}</p>
    <p><Link href={tool.route}>Open {tool.shortName || tool.name}</Link></p>

    {tool.features && tool.features.length > 0 && (
      <>
        <h4>Features</h4>
        <ul>{tool.features.map((f, i) => <li key={i}>{f}</li>)}</ul>
      </>
    )}

    {tool.useCases && tool.useCases.length > 0 && (
      <>
        <h4>When to use it</h4>
        <ul>{tool.useCases.map((u, i) => <li key={i}>{u}</li>)}</ul>
      </>
    )}

    {tool.options && tool.options.length > 0 && (
      <>
        <h4>Options</h4>
        <ul className="rows">
          {tool.options.map((o, i) => (
            <li key={i}>
              <b>{o.name}</b>
              <span>
                {o.description}
                {(o.type || o.defaultValue !== undefined) && (
                  <small>
                    {o.type}
                    {o.type && o.defaultValue !== undefined && ' · '}
                    {o.defaultValue !== undefined && `default ${String(o.defaultValue)}`}
                  </small>
                )}
              </span>
            </li>
          ))}
        </ul>
      </>
    )}

    {tool.examples && tool.examples.length > 0 && (
      <>
        <h4>Examples</h4>
        {tool.examples.map((e, i) => (
          <CodeExample key={i} title={e.title} description={e.description} input={e.input} output={e.output} />
        ))}
      </>
    )}

    {tool.notes && tool.notes.length > 0 && (
      <>
        <h4>Good to know</h4>
        <ul>{tool.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      </>
    )}

    {tool.limitations && tool.limitations.length > 0 && (
      <>
        <h4>Limitations</h4>
        <ul>{tool.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </>
    )}
  </section>
);
