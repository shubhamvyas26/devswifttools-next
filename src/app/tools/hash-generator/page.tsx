'use client';

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Hash, RotateCcw } from 'lucide-react';

export default function HashGeneratorPage() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');

  const generateHash = async () => {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(input);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      setOutput(hashHex);
    } catch (error) {
      setOutput('Error: Hash generation failed');
    }
  };

  const reset = () => {
    setInput('');
    setOutput('');
  };

  const actions: ToolAction[] = [
    {
      label: 'Generate Hash',
      onClick: generateHash,
      icon: Hash,
      variant: 'primary',
      disabled: !input.trim(),
    },
    {
      label: 'Reset',
      onClick: reset,
      icon: RotateCcw,
      variant: 'secondary',
    },
  ];

  return (
    <div className="flex flex-col h-full p-6 space-y-6">
      <ToolHeader
        title="SHA-256 Hash Generator"
        description="Generate SHA-256 cryptographic hashes from text"
      />

      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
        <p className="text-sm text-blue-800 dark:text-blue-200">
          SHA-256 is a cryptographic hash function that produces a 256-bit hash value.
          It is commonly used for data integrity verification and password hashing.
        </p>
      </div>

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolInput
          value={input}
          onChange={setInput}
          label="Input Text"
          placeholder="Enter text to hash..."
        />

        <ToolOutput
          value={output}
          label="SHA-256 Hash"
          placeholder="Hash will appear here..."
        />
      </div>
    </div>
  );
}
