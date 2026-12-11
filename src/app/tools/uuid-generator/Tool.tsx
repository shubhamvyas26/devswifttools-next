'use client';

/**
 * UUID Generator
 * Generate UUID/GUID identifiers
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench } from '@/components/tools/Workbench';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { RefreshCw, Hash } from 'lucide-react';
import { uuidv7 } from '@/lib/tools/micro';

export default function UuidGeneratorPage() {
  const [uuids, setUuids] = useState<string[]>([]);
  const [count, setCount] = useState(1);
  const [version, setVersion] = useState<'4' | '7'>('4');

  // v4: all random. v7: creation time first, so IDs sort and index well in databases.
  const generateUuid = (): string => (version === '7' ? uuidv7() : crypto.randomUUID());

  const handleGenerate = () => {
    const newUuids = Array.from({ length: count }, () => generateUuid());
    setUuids(newUuids);
  };

  const reset = () => {
    setUuids([]);
    setCount(1);
    setVersion('4');
  };

  const actions: ToolAction[] = [
    {
      label: 'Generate',
      onClick: handleGenerate,
      icon: Hash,
      variant: 'primary',
    },
    {
      label: 'Regenerate',
      onClick: handleGenerate,
      icon: RefreshCw,
      variant: 'secondary',
      disabled: uuids.length === 0,
    },
    {
      label: 'Reset',
      onClick: reset,
      icon: RefreshCw,
      variant: 'secondary',
    },
  ];

  return (
    <>
      <ToolHeader title="UUID Generator" description="Random v4 or time-ordered v7 identifiers" />
      <Workbench fill={false} bar={<ToolActions actions={actions} />} status={uuids.length ? `${uuids.length} UUID${uuids.length > 1 ? 's' : ''} · version ${version} · ${version === '7' ? 'time-ordered' : 'random'}` : 'Ready'}>
        <div className="pane">
          <div className="pane-head"><b>Options</b></div>
          <div className="pane-body"><div className="wb-body">
            <div className="fields">
              <label className="field">
                <span>Version</span>
                <select className="ctl" value={version} onChange={(e) => setVersion(e.target.value as '4' | '7')}>
                  <option value="4">v4 (random)</option>
                  <option value="7">v7 (time-ordered)</option>
                </select>
              </label>
              <label className="field">
                <span>How many <small>1–100</small></span>
                <input className="ctl" type="number" min="1" max="100" value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(100, parseInt(e.target.value) || 1)))} />
              </label>
            </div>
          </div></div>
        </div>
        <ToolOutput value={uuids.join('\n')} label="UUIDs" placeholder="Choose how many, then Generate." />
      </Workbench>
    </>
  );
}
