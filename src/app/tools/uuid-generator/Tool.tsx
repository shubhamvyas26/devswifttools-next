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

export default function UuidGeneratorPage() {
  const [uuids, setUuids] = useState<string[]>([]);
  const [count, setCount] = useState(1);

  // RFC 4122 version 4 from the browser's cryptographic random source.
  const generateUuid = (): string => crypto.randomUUID();

  const handleGenerate = () => {
    const newUuids = Array.from({ length: count }, () => generateUuid());
    setUuids(newUuids);
  };

  const reset = () => {
    setUuids([]);
    setCount(1);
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
      <ToolHeader title="UUID Generator" description="Generate universally unique identifiers (UUID v4)" />
      <Workbench bar={<ToolActions actions={actions} />} status={uuids.length ? `${uuids.length} UUID${uuids.length > 1 ? 's' : ''} · version 4 · random` : 'Ready'}>
        <div className="pane">
          <div className="pane-head"><b>Options</b></div>
          <div className="pane-body"><div className="wb-body">
            <div className="fields">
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
