'use client';

import { useState, useEffect } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Tabs } from '@/components/tools/Tabs';
import { Workbench } from '@/components/tools/Workbench';
import { Lock, Unlock, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';

/** `start` and `title` let an alias page (base64-decode) open in the other direction under its own name. */
export default function Base64GeneratorPage({ start = 'encode', title = 'Base64 Encoder/Decoder' }: { start?: 'encode' | 'decode'; title?: string }) {
  const { settings } = useAppStore();
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState<'encode' | 'decode'>(start);

  const handleEncode = () => {
    try {
      // UTF-8 first, so accents, CJK and emoji encode instead of throwing.
      const bytes = new TextEncoder().encode(input);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const encoded = btoa(bin);
      setOutput(encoded);
    } catch (error) {
      setOutput('Error: Encoding failed');
    }
  };

  const handleDecode = () => {
    try {
      const bin = atob(input.trim());
      const decoded = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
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
    <>
      <ToolHeader
        title={title}
        description="Encode text to Base64 or decode Base64 strings"
      />

      <Workbench
        bar={
          <>
            <Tabs tabs={tabs} activeTab={mode} onTabChange={handleTabChange} label="Direction" />
            {settings.autoConvert && <span className="chip" data-state="ready"><i className="dot" aria-hidden="true" />Auto-convert</span>}
            <ToolActions actions={actions} />
          </>
        }
      >
        <ToolInput
          value={input}
          onChange={setInput}
          label={mode === 'encode' ? 'Text to encode' : 'Base64 to decode'}
          placeholder={mode === 'encode' ? 'Enter text to encode to Base64…' : 'Paste a Base64 string to decode…'}
        />
        <ToolOutput
          value={output}
          label={mode === 'encode' ? 'Base64' : 'Decoded text'}
          placeholder={mode === 'encode' ? 'The Base64 string appears here.' : 'The decoded text appears here.'}
        />
      </Workbench>
    </>
  );
}
