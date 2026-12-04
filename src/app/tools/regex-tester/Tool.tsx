'use client';

import { useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { runRegex } from '@/lib/tools/devtools';

export default function RegexTesterTool() {
  const [pattern, setPattern] = useState('');
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState('');
  const r = useMemo(() => {
    if (!pattern) return null;
    try {
      const ms = runRegex(pattern, flags.replace(/[^dgimsuvy]/g, ''), text);
      const out = ms.map((m, i) => {
        const g = m.groups.map((v, k) => `   $${k + 1} ${v === undefined ? '(no match)' : JSON.stringify(v)}`);
        const n = Object.entries(m.named ?? {}).map(([k, v]) => `   ${k} ${v === undefined ? '(no match)' : JSON.stringify(v)}`);
        return [`#${i + 1}  at ${m.index}  ${JSON.stringify(m.text)}`, ...g, ...n].join('\n');
      });
      return { ok: true, count: ms.length, text: out.join('\n\n') };
    } catch (e) {
      return { ok: false, count: 0, text: (e as Error).message };
    }
  }, [pattern, flags, text]);

  return (
    <>
      <ToolHeader title="Regex Tester" description="Test JavaScript regular expressions" onSample={() => { setPattern('(?<year>\\d{4})-(\\d{2})-(\\d{2})'); setFlags('g'); setText('Released 2024-05-14, patched 2024-06-02.\nNext review: 2025-01-10'); }} />
      <Workbench
        bar={
          <>
            <StateChip state={!r ? 'empty' : r.ok ? 'ready' : 'error'} label={!r ? 'Enter a pattern' : r.ok ? `${r.count} match${r.count === 1 ? '' : 'es'}` : 'Invalid pattern'} />
            <label className="sr" htmlFor="rx-pattern">Pattern</label>
            <input id="rx-pattern" className="ctl bar-field" style={{ flex: '1 1 260px' }} value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="Pattern, without slashes: \\d+" spellCheck={false} autoComplete="off" />
            <label className="sr" htmlFor="rx-flags">Flags</label>
            <input id="rx-flags" className="ctl bar-field" style={{ width: 72 }} value={flags} onChange={(e) => setFlags(e.target.value)} placeholder="gimsu" spellCheck={false} autoComplete="off" />
          </>
        }
      >
        <ToolInput value={text} onChange={setText} label="Test text" placeholder="Paste the text to search." />
        <ToolOutput value={r?.text ?? ''} label="Matches and groups" placeholder="Each match appears here with its position and capture groups." />
      </Workbench>
    </>
  );
}
