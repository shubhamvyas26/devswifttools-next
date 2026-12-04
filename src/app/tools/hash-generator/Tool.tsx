'use client';

import { useState, useEffect } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Tabs } from '@/components/tools/Tabs';
import { Workbench } from '@/components/tools/Workbench';
import { Hash, ShieldCheck, RotateCcw, Eye, EyeOff } from 'lucide-react';
import { useAppStore } from '@/lib/store/appStore';

export default function HashGeneratorPage() {
  const { settings } = useAppStore();
  const [mode, setMode] = useState<'hash' | 'verify'>('hash');
  const [input, setInput] = useState('');
  const [salt, setSalt] = useState('');
  const [showSalt, setShowSalt] = useState(false);
  const [output, setOutput] = useState('');
  const [hashToVerify, setHashToVerify] = useState('');
  const [verifyResult, setVerifyResult] = useState<'match' | 'no-match' | null>(null);

  const generateHash = async (textToHash: string, saltValue: string = '') => {
    try {
      const encoder = new TextEncoder();
      // Combine input with salt if provided
      const combined = saltValue ? `${textToHash}${saltValue}` : textToHash;
      const data = encoder.encode(combined);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return hashHex;
    } catch (error) {
      throw new Error('Hash generation failed');
    }
  };

  const handleGenerateHash = async () => {
    try {
      const hash = await generateHash(input, salt);
      setOutput(hash);
    } catch (error) {
      setOutput('Error: Hash generation failed');
    }
  };

  const handleVerifyHash = async () => {
    try {
      const generatedHash = await generateHash(input, salt);
      const match = generatedHash.toLowerCase() === hashToVerify.toLowerCase().trim();
      setVerifyResult(match ? 'match' : 'no-match');
      setOutput(match ? '✓ Hash matches!' : '✗ Hash does not match');
    } catch (error) {
      setOutput('Error: Verification failed');
      setVerifyResult(null);
    }
  };

  const handleProcess = () => {
    if (mode === 'hash') {
      handleGenerateHash();
    } else {
      handleVerifyHash();
    }
  };

  const reset = () => {
    setInput('');
    setSalt('');
    setOutput('');
    setHashToVerify('');
    setVerifyResult(null);
  };

  // Auto-convert when autoConvert is enabled
  useEffect(() => {
    if (!settings.autoConvert || !input.trim()) {
      if (!input.trim()) {
        setOutput('');
        setVerifyResult(null);
      }
      return;
    }

    if (mode === 'verify' && !hashToVerify.trim()) {
      return;
    }

    const timer = setTimeout(() => {
      handleProcess();
    }, 300); // Debounce for 300ms

    return () => clearTimeout(timer);
  }, [input, salt, hashToVerify, mode, settings.autoConvert]);

  const handleTabChange = (tabId: string) => {
    setMode(tabId as 'hash' | 'verify');
    setOutput('');
    setVerifyResult(null);
  };

  const tabs = [
    { id: 'hash', label: 'Hash', icon: Hash },
    { id: 'verify', label: 'Verify', icon: ShieldCheck },
  ];

  const actions: ToolAction[] = [
    {
      label: mode === 'hash' ? 'Generate Hash' : 'Verify Hash',
      onClick: handleProcess,
      icon: mode === 'hash' ? Hash : ShieldCheck,
      variant: 'primary',
      disabled: !input.trim() || (mode === 'verify' && !hashToVerify.trim()),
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
        title="SHA-256 Hash Generator"
        description="Generate SHA-256 cryptographic hashes with optional salt"
      />

      <Workbench
        bar={
          <>
            <Tabs tabs={tabs} activeTab={mode} onTabChange={handleTabChange} label="Mode" />
            <label className="chip" title="Appended to the input before hashing">
              Salt
              <input
                type={showSalt ? 'text' : 'password'}
                value={salt}
                onChange={(e) => setSalt(e.target.value)}
                placeholder="optional"
                aria-label="Salt (optional)"
                style={{ width: '14ch', textAlign: 'left' }}
              />
              <button type="button" className="step" onClick={() => setShowSalt(!showSalt)} aria-label={showSalt ? 'Hide salt' : 'Show salt'}>
                {showSalt ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </label>
            {settings.autoConvert && <span className="chip" data-state="ready"><i className="dot" aria-hidden="true" />Auto-hash</span>}
            <ToolActions actions={actions} />
          </>
        }
      >
        {mode === 'hash' ? (
          <>
            <ToolInput value={input} onChange={setInput} label="Input text" placeholder="Enter text to hash…" />
            <ToolOutput value={output} label="SHA-256" placeholder="The 64-character hex digest appears here." />
          </>
        ) : (
          <>
            <ToolInput value={input} onChange={setInput} label="Text to verify" placeholder="Enter the original text…" />
            <ToolInput value={hashToVerify} onChange={setHashToVerify} label="Expected hash" placeholder="Paste the SHA-256 hash to compare against…" />
          </>
        )}
      </Workbench>
      {mode === 'verify' && verifyResult && (
        <div className="wb">
          <div className="verdict" data-ok={verifyResult === 'match'} role="status" style={{ borderTop: 0 }}>{output}</div>
        </div>
      )}
    </>
  );
}
