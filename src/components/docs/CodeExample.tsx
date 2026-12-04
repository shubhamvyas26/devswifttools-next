import React from 'react';
import { CopyButton } from './CopyButton';

interface CodeExampleProps {
  title?: string;
  input?: string;
  output?: string;
  code?: string;
  language?: string;
  description?: string;
}

/** An example as the tool shows it: input pane and output pane, each copyable. */
export const CodeExample: React.FC<CodeExampleProps> = ({ title, input, output, code, description }) => {
  const panes = code && !input && !output
    ? [{ label: 'Code', text: code }]
    : [input && { label: 'Input', text: input }, output && { label: 'Output', text: output }].filter(Boolean) as { label: string; text: string }[];

  return (
    <>
      {title && <p className="ex-title">{title}</p>}
      {description && <p>{description}</p>}
      <div className={`ex${panes.length === 1 ? ' one' : ''}`}>
        {panes.map(p => (
          <div key={p.label}>
            <header>{p.label}<CopyButton text={p.text} /></header>
            <pre><code>{p.text}</code></pre>
          </div>
        ))}
      </div>
    </>
  );
};
