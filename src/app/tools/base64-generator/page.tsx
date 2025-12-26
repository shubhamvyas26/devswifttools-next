'use client';

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Lock, Unlock, RotateCcw } from 'lucide-react';

export default function Base64GeneratorPage() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');

  const handleEncode = () => {
    try {
      const encoded = btoa(input);
      setOutput(encoded);
    } catch (error) {
      setOutput('Error: Encoding failed');
    }
  };

  const handleDecode = () => {
    try {
      const decoded = atob(input);
      setOutput(decoded);
    } catch (error) {
      setOutput('Error: Invalid Base64 string');
    }
  };

  const handleProcess = () => {
    if (mode === 'encode') {
      handleEncode();
    } else {
      handleDecode();
    }
  };

  const reset = () => {
    setInput('');
    setOutput('');
  };

  const actions: ToolAction[] = [
    {
      label: mode === 'encode' ? 'Encode' : 'Decode',
      onClick: handleProcess,
      icon: mode === 'encode' ? Lock : Unlock,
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
        title="Base64 Encoder/Decoder"
        description="Encode text to Base64 or decode Base64 strings"
      />

      <div className="flex gap-4">
        <button
          onClick={() => { setMode('encode'); setOutput(''); }}
          className={
            mode === 'encode'
              ? 'px-4 py-2 rounded-xl font-medium transition-all bg-indigo-600 text-white'
              : 'px-4 py-2 rounded-xl font-medium transition-all bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 text-gray-700 dark:text-gray-300'
          }
        >
          Encode
        </button>
        <button
          onClick={() => { setMode('decode'); setOutput(''); }}
          className={
            mode === 'decode'
              ? 'px-4 py-2 rounded-xl font-medium transition-all bg-indigo-600 text-white'
              : 'px-4 py-2 rounded-xl font-medium transition-all bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 text-gray-700 dark:text-gray-300'
          }
        >
          Decode
        </button>
      </div>

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolInput
          value={input}
          onChange={setInput}
          label={mode === 'encode' ? 'Text to Encode' : 'Base64 to Decode'}
          placeholder={mode === 'encode' ? 'Enter text to encode...' : 'Enter Base64 string to decode...'}
        />

        <ToolOutput
          value={output}
          label={mode === 'encode' ? 'Base64 Output' : 'Decoded Text'}
          placeholder={mode === 'encode' ? 'Base64 encoded text will appear here...' : 'Decoded text will appear here...'}
        />
      </div>
    </div>
  );
}
