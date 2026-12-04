'use client';

import { useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { decodeJwt } from '@/lib/tools/devtools';

// jwt.io's public sample token: HS256, sub 1234567890, iat 2018-01-18.
const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

export default function JwtDecoderTool() {
  const [input, setInput] = useState('');
  const r = useMemo(() => {
    if (!input.trim()) return null;
    try {
      const j = decodeJwt(input);
      const text = [
        '// Header', JSON.stringify(j.header, null, 2), '',
        '// Payload', JSON.stringify(j.payload, null, 2),
        ...(j.claims.length ? ['', '// Times', ...j.claims] : []),
        '', '// Signature (not verified)', j.signature,
      ].join('\n');
      return { ok: true, text, expired: j.claims.includes('Status: expired') };
    } catch (e) {
      return { ok: false, text: (e as Error).message, expired: false };
    }
  }, [input]);

  return (
    <>
      <ToolHeader title="JWT Decoder" description="Decode a JSON Web Token" onSample={() => setInput(SAMPLE)} />
      <Workbench
        bar={<StateChip state={!r ? 'empty' : r.ok ? 'ready' : 'error'} label={!r ? 'Waiting for a token' : !r.ok ? 'Invalid JWT' : r.expired ? 'Decoded · expired' : 'Decoded'} />}
        status={r?.ok ? 'Decoded in this tab · signature not verified' : undefined}
      >
        <ToolInput value={input} onChange={setInput} label="Token" placeholder="Paste a JWT (eyJ…). A leading 'Bearer ' is fine." />
        <ToolOutput value={r?.text ?? ''} label="Header and payload" placeholder="The decoded header, payload and expiry appear here." />
      </Workbench>
    </>
  );
}
