'use client';

import { useMemo, useState, useEffect } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { parseCron, describeCron, nextRuns } from '@/lib/tools/devtools';

const EXAMPLES = ['*/5 * * * *', '0 * * * *', '30 9 * * 1-5', '0 0 1 * *', '0 3 * * sun', '@daily'];

export default function CronExpressionTool() {
  const [input, setInput] = useState('');
  const [from, setFrom] = useState<Date | null>(null);
  useEffect(() => setFrom(new Date()), []); // next runs depend on the visitor's clock and time zone
  const r = useMemo(() => {
    const expr = input.trim();
    if (!expr) return null;
    try {
      const c = parseCron(expr);
      const runs = from ? nextRuns(c, from, 5) : [];
      const fmt = (d: Date) => d.toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return { ok: true, text: [describeCron(c), '', `Next runs (${tz})`, ...(runs.length ? runs.map((d) => `  ${fmt(d)}`) : ['  None in the next 5 years.'])].join('\n') };
    } catch (e) {
      return { ok: false, text: (e as Error).message };
    }
  }, [input, from]);

  return (
    <>
      <ToolHeader title="Cron Expression Builder" description="Read cron expressions in plain English" onSample={() => setInput('30 9 * * 1-5')} />
      <Workbench fill={false}
        bar={
          <>
            <StateChip state={!r ? 'empty' : r.ok ? 'ready' : 'error'} label={!r ? 'Waiting for an expression' : r.ok ? 'Valid cron' : 'Invalid cron'} />
            <span className="wb-sep" aria-hidden="true" />
            {EXAMPLES.map((x) => <button key={x} type="button" className="chip" style={{ fontFamily: 'var(--mono)' }} onClick={() => setInput(x)}>{x}</button>)}
          </>
        }
        status="minute · hour · day of month · month · day of week"
      >
        <ToolInput value={input} onChange={setInput} label="Expression" placeholder={'Five fields: minute hour day month weekday\ne.g. 30 9 * * 1-5'} />
        <ToolOutput value={r?.text ?? ''} label="Meaning and next runs" placeholder="A plain-English reading and the next five run times appear here." />
      </Workbench>
    </>
  );
}
