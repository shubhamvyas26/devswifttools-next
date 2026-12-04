'use client';

import { useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { jsonToTs } from '@/lib/tools/devtools';

const SAMPLE = `{
  "id": 42,
  "name": "Ada",
  "email": "ada@example.com",
  "roles": ["admin", "editor"],
  "address": { "city": "London", "zip": "N1" },
  "orders": [
    { "sku": "A-1", "qty": 2, "note": "gift" },
    { "sku": "B-7", "qty": 1 }
  ],
  "deletedAt": null
}`;

export default function JsonToTypescriptTool() {
  const [input, setInput] = useState('');
  const [root, setRoot] = useState('Root');
  const r = useMemo(() => {
    if (!input.trim()) return null;
    try { return { ok: true, text: jsonToTs(input, root.trim() || 'Root') }; }
    catch (e) { return { ok: false, text: (e as Error).message }; }
  }, [input, root]);
  const count = r?.ok ? (r.text.match(/^export /gm) ?? []).length : 0;

  return (
    <>
      <ToolHeader title="JSON to TypeScript" description="Generate TypeScript interfaces from JSON" onSample={() => setInput(SAMPLE)} />
      <Workbench
        bar={
          <>
            <StateChip state={!r ? 'empty' : r.ok ? 'ready' : 'error'} label={!r ? 'Waiting for JSON' : r.ok ? `${count} type${count === 1 ? '' : 's'}` : 'Invalid JSON'} />
            <label className="sr" htmlFor="ts-root">Root type name</label>
            <input id="ts-root" className="ctl bar-field" style={{ width: 140 }} value={root} onChange={(e) => setRoot(e.target.value)} placeholder="Root" spellCheck={false} autoComplete="off" />
          </>
        }
      >
        <ToolInput value={input} onChange={setInput} label="JSON" placeholder="Paste a JSON sample, such as an API response." />
        <ToolOutput value={r?.text ?? ''} label="TypeScript" placeholder="Interfaces inferred from the sample appear here." />
      </Workbench>
    </>
  );
}
