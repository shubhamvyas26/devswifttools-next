'use client';

import { useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { parseColor, describeColor, toHex } from '@/lib/tools/devtools';

export default function ColorConverterTool() {
  const [input, setInput] = useState('');
  const r = useMemo(() => {
    if (!input.trim()) return null;
    try { const c = parseColor(input); return { ok: true, hex: toHex(c), text: describeColor(c) }; }
    catch (e) { return { ok: false, hex: '', text: (e as Error).message }; }
  }, [input]);

  return (
    <>
      <ToolHeader title="Color Converter" description="Convert HEX, RGB and HSL colors" onSample={() => setInput('rgb(204, 124, 94)')} />
      <Workbench fill={false}
        bar={
          <>
            <StateChip state={!r ? 'empty' : r.ok ? 'ready' : 'error'} label={!r ? 'Waiting for a color' : r.ok ? r.hex : 'Unrecognised color'} />
            {r?.ok && <span className="swatch" style={{ background: r.hex }} role="img" aria-label={`Swatch of ${r.hex}`} />}
          </>
        }
      >
        <ToolInput value={input} onChange={setInput} label="Color" placeholder={'#cc7c5e, rgb(204 124 94) or hsl(16 52% 58%)'} />
        <ToolOutput value={r?.text ?? ''} label="Formats and contrast" placeholder="HEX, RGB, HSL and the WCAG contrast against white and black appear here." />
      </Workbench>
    </>
  );
}
