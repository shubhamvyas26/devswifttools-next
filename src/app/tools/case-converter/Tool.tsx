'use client';

import { useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { convertCases } from '@/lib/tools/devtools';

export default function CaseConverterTool() {
  const [input, setInput] = useState('');
  const output = useMemo(() => convertCases(input), [input]);
  const lines = input.split('\n').filter((l) => /[A-Za-z0-9]/.test(l)).length;

  return (
    <>
      <ToolHeader title="Case Converter" description="Convert text between naming cases" onSample={() => setInput('user profile id\nparseHTTPResponse\nMAX_RETRY_COUNT')} />
      <Workbench bar={<StateChip state={lines ? 'ready' : 'empty'} label={lines ? `${lines} line${lines > 1 ? 's' : ''}` : 'Waiting for input'} />}>
        <ToolInput value={input} onChange={setInput} label="Text" placeholder={'One name or phrase per line:\nuser profile id\nparseHTTPResponse'} />
        <ToolOutput value={output} label="Every case" placeholder="camelCase, PascalCase, snake_case, kebab-case and more appear here." />
      </Workbench>
    </>
  );
}
