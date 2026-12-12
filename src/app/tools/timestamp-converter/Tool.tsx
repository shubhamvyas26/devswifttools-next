'use client';

import { useMemo, useState, useEffect } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { convertTimestamp } from '@/lib/tools/devtools';

export default function TimestampConverterTool() {
  const [input, setInput] = useState('');
  const [now, setNow] = useState<number | null>(null);
  // The live clock starts after mount, so server and client render the same first frame.
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const output = useMemo(() => input.split('\n').map((l) => convertTimestamp(l)).filter(Boolean).join('\n\n'), [input]);
  const lines = input.split('\n').filter((l) => l.trim()).length;
  const add = (v: string) => setInput((s) => (s.trim() ? `${s.replace(/\n*$/, '')}\n${v}` : v));

  return (
    <>
      <ToolHeader title="Timestamp Converter" description="Convert Unix timestamps and dates" onSample={() => setInput('1700000000\n1796973078134\n2026-12-11 07:11:18.134 UTC\n2026-12-11T12:41:18.134+05:30[Asia/Kolkata]\n2026-12-10 23:11:18.134 -08:00\n20261211T124118+0530\nFri, 11 Dec 2026 07:11:18 GMT')} />
      <Workbench fill={false}
        bar={
          <>
            <StateChip state={lines ? 'ready' : 'empty'} label={lines ? `${lines} value${lines > 1 ? 's' : ''}` : 'Waiting for input'} />
            <span className="chip" aria-live="off" style={{ fontFamily: 'var(--mono)' }}>Now {now === null ? '…' : Math.floor(now / 1000)}</span>
            <button type="button" className="wb-btn" onClick={() => add(String(Math.floor(Date.now() / 1000)))}>Insert now (s)</button>
            <button type="button" className="wb-btn ghost" onClick={() => add(String(Date.now()))}>Insert now (ms)</button>
          </>
        }
      >
        <ToolInput value={input} onChange={setInput} label="Timestamps or dates" placeholder={'One per line:\n1700000000\n1700000000000\n2024-02-29T12:00:00Z'} />
        <ToolOutput value={output} label="Converted" placeholder="UTC, local time, seconds, milliseconds and relative time appear here." />
      </Workbench>
    </>
  );
}
