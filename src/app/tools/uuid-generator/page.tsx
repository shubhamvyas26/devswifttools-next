'use client';

/**
 * UUID Generator
 * Generate UUID/GUID identifiers
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { RefreshCw, Hash } from 'lucide-react';

export default function UuidGeneratorPage() {
  const [uuids, setUuids] = useState<string[]>([]);
  const [count, setCount] = useState(1);

  const generateUuid = (): string => {
    // Simple UUID v4 generator
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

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
    <div className="flex flex-col h-full p-6 space-y-6">
      <ToolHeader
        title="UUID Generator"
        description="Generate universally unique identifiers (UUID v4)"
      />

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
          Number of UUIDs
        </label>
        <input
          type="number"
          min="1"
          max="100"
          value={count}
          onChange={(e) => setCount(Math.max(1, Math.min(100, parseInt(e.target.value) || 1)))}
          className="w-32 px-4 py-2 font-mono text-sm
            bg-white/70 dark:bg-[#030712]/70
            backdrop-blur-xl
            border border-slate-200/60 dark:border-white/15
            rounded-xl
            text-gray-900 dark:text-gray-100
            focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
            transition-all duration-200"
        />
      </div>

      <ToolActions actions={actions} />

      <ToolOutput
        value={uuids.join('\n')}
        label="Generated UUIDs"
        placeholder="Click 'Generate' to create UUIDs..."
        rows={15}
      />
    </div>
  );
}
