import React from 'react';
import { ToolDefinition } from '@/data/tools.registry';
import { CodeExample } from './CodeExample';

/** The extra reference some tools have in the long-form registry: options, worked examples, notes and limits. */
export const ToolExtras: React.FC<{ tool: ToolDefinition }> = ({ tool }) => (
  <>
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
  </>
);
