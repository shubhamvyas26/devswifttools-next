'use client';

import { useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { Tabs } from '@/components/tools/Tabs';
import { urlEncode, urlDecode } from '@/lib/tools/devtools';

/** `start` and `title` let an alias page (url-decoder) open in the other direction under its own name. */
export default function UrlEncoderTool({ start = 'encode', title = 'URL Encoder / Decoder' }: { start?: 'encode' | 'decode'; title?: string }) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'encode' | 'decode'>(start);
  const r = useMemo(() => {
    if (!input) return null;
    try { return { ok: true, text: mode === 'encode' ? urlEncode(input) : urlDecode(input) }; }
    catch { return { ok: false, text: 'This is not valid percent-encoding: a % must be followed by two hex digits.' }; }
  }, [input, mode]);

  return (
    <>
      <ToolHeader title={title} description="Percent-encode and decode text" onSample={() => { setMode('decode'); setInput('https://example.com/search?q=caf%C3%A9%20au%20lait&lang=en&page=2'); }} />
      <Workbench
        bar={
          <>
            <Tabs tabs={[{ id: 'encode', label: 'Encode' }, { id: 'decode', label: 'Decode' }]} activeTab={mode} onTabChange={(id) => setMode(id as 'encode' | 'decode')} label="Direction" />
            <StateChip state={!r ? 'empty' : r.ok ? 'ready' : 'error'} label={!r ? 'Waiting for input' : r.ok ? (mode === 'encode' ? 'Encoded' : 'Decoded') : 'Invalid encoding'} />
          </>
        }
      >
        <ToolInput value={input} onChange={setInput} label={mode === 'encode' ? 'Text to encode' : 'Encoded text or URL'} placeholder={mode === 'encode' ? 'Type text to percent-encode, e.g. café & co' : 'Paste encoded text or a full URL to decode'} />
        <ToolOutput value={r?.text ?? ''} label={mode === 'encode' ? 'Encoded' : 'Decoded'} placeholder={mode === 'encode' ? 'The encoded text appears here.' : 'The decoded text appears here, with query parameters listed for a full URL.'} />
      </Workbench>
    </>
  );
}
