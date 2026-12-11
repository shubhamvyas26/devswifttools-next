'use client';

import { useEffect, useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { convertZone } from '@/lib/tools/devtools';

function ZoneSelect({ id, label, value, onChange, zones }: { id: string; label: string; value: string; onChange: (z: string) => void; zones: string[] }) {
  return (
    <>
      <label htmlFor={id} className="wb-label">{label}</label>
      <select id={id} className="ctl bar-field" value={value} onChange={(e) => onChange(e.target.value)}>
        {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
      </select>
    </>
  );
}

export default function TimezoneConverterTool() {
  const [input, setInput] = useState('');
  const [from, setFrom] = useState('UTC');
  const [to, setTo] = useState('UTC');
  const [zones, setZones] = useState<string[]>(['UTC']);
  // Zone list and the visitor's own zone come from the browser, after mount, so the first render matches the server.
  useEffect(() => {
    const all = Intl.supportedValuesOf?.('timeZone') ?? [];
    setZones(['UTC', ...all.filter((z) => z !== 'UTC')]);
    setTo(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  }, []);
  const output = useMemo(() => input.split('\n').map((l) => convertZone(l, from, to)).filter(Boolean).join('\n\n'), [input, from, to]);
  const lines = input.split('\n').filter((l) => l.trim()).length;
  const bad = /\n {2}(Use |Not a valid)/.test(output);

  return (
    <>
      <ToolHeader title="Time Zone Converter" description="Convert times between UTC and any time zone" onSample={() => { setFrom('UTC'); setTo('America/New_York'); setInput('2026-07-01 14:30\n09:00\nnow'); }} />
      <Workbench fill={false}
        bar={
          <>
            <StateChip state={!lines ? 'empty' : bad ? 'error' : 'ready'} label={!lines ? 'Waiting for a time' : bad ? 'Check the input' : `${lines} time${lines > 1 ? 's' : ''}`} />
            <ZoneSelect id="tz-from" label="From" value={from} onChange={setFrom} zones={zones} />
            <button type="button" className="wb-btn ghost" onClick={() => { setFrom(to); setTo(from); }} aria-label="Swap from and to zones">⇄ Swap</button>
            <ZoneSelect id="tz-to" label="To" value={to} onChange={setTo} zones={zones} />
          </>
        }
        status="Daylight saving is handled per date"
      >
        <ToolInput value={input} onChange={setInput} label={`Times in ${from}`} placeholder={'One per line:\n2026-07-01 14:30\n09:00   (today)\nnow\n2026-07-01T14:30Z   (offset wins over From)'} />
        <ToolOutput value={output} label={`In ${to}`} placeholder="The converted time, UTC and offsets appear here." />
      </Workbench>
    </>
  );
}
