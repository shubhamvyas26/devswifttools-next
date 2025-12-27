'use client';

import { useState, useEffect } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Tabs, TabPanel } from '@/components/tools/Tabs';
import { Lock, Unlock, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';

export default function Base64GeneratorPage() {
  const { settings } = useAppStore();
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

  // Auto-convert when autoConvert is enabled
  useEffect(() => {
    if (!settings.autoConvert || !input.trim()) {
      if (!input.trim()) setOutput('');
      return;
    }

    const timer = setTimeout(() => {
      handleProcess();
    }, 300); // Debounce for 300ms

    return () => clearTimeout(timer);
  }, [input, mode, settings.autoConvert]);

  const handleTabChange = (tabId: string) => {
    setMode(tabId as 'encode' | 'decode');
    setOutput(''); // Clear output when switching tabs
  };

  const tabs = [
    { id: 'encode', label: 'Encode', icon: Lock },
    { id: 'decode', label: 'Decode', icon: Unlock },
  ];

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
    <div className="flex flex-col h-full space-y-6">
      <ToolHeader
        title="Base64 Encoder/Decoder"
        description="Encode text to Base64 or decode Base64 strings"
      />

      {/* Tabs for Encode/Decode */}
      <Tabs tabs={tabs} activeTab={mode} onTabChange={handleTabChange} />

      {/* Auto-convert indicator */}
      {settings.autoConvert && (
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          Auto-convert enabled
        </div>
      )}

      <ToolActions actions={actions} />

      <TabPanel tabId="encode" activeTab={mode}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ToolInput
            value={input}
            onChange={setInput}
            label="Text to Encode"
            placeholder="Enter text to encode to Base64..."
          />

          <ToolOutput
            value={output}
            label="Base64 Output"
            placeholder="Base64 encoded text will appear here..."
          />
        </div>
      </TabPanel>

      <TabPanel tabId="decode" activeTab={mode}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ToolInput
            value={input}
            onChange={setInput}
            label="Base64 to Decode"
            placeholder="Enter Base64 string to decode..."
          />

          <ToolOutput
            value={output}
            label="Decoded Text"
            placeholder="Decoded text will appear here..."
          />
        </div>
      </TabPanel>
    </div>
  );
}
