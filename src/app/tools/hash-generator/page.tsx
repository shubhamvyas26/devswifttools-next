'use client';

import { useState, useEffect } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Tabs, TabPanel } from '@/components/tools/Tabs';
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
    <div className="flex flex-col h-full space-y-6">
      

      <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
        {/* Tabs for Hash/Verify */}
        <div>
          <ToolHeader
            title="SHA-256 Hash Generator"
            description="Generate SHA-256 cryptographic hashes with optional salt"
          />
          <Tabs tabs={tabs} activeTab={mode} onTabChange={handleTabChange} />
        </div>
        {/* <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
          <p className="text-sm text-blue-800 dark:text-blue-200">
            <strong>Note:</strong> SHA-256 is a one-way cryptographic hash function.
            Hashes cannot be reversed (decrypted). Adding a salt increases security for password hashing.
          </p>
        </div> */}
      </div>

      {/* Auto-convert indicator */}
      {settings.autoConvert && (
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          Auto-convert enabled
        </div>
      )}

      {/* Salt Input (optional) */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
          Salt (Optional)
          <span className="text-xs text-slate-500 dark:text-slate-400">
            — Adds extra security for password hashing
          </span>
        </label>
        <div className="relative">
          <input
            type={showSalt ? 'text' : 'password'}
            value={salt}
            onChange={(e) => setSalt(e.target.value)}
            placeholder="Enter optional salt value..."
            className="w-full px-4 py-2 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all font-mono text-sm"
          />
          <button
            type="button"
            onClick={() => setShowSalt(!showSalt)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          >
            {showSalt ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <ToolActions actions={actions} />

      <TabPanel tabId="hash" activeTab={mode}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
      </TabPanel>

      <TabPanel tabId="verify" activeTab={mode}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ToolInput
              value={input}
              onChange={setInput}
              label="Input Text to Verify"
              placeholder="Enter text to verify..."
            />
            <ToolInput
            value={hashToVerify}
            onChange={setHashToVerify}
            label="Hash to Compare Against"
            placeholder="Enter SHA-256 hash to verify against..."
          />
          </div>

          {/* Verification Result */}
          {verifyResult && (
            <div
              className={`p-4 rounded-xl border ${
                verifyResult === 'match'
                  ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                  : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
              }`}
            >
              <p
                className={`text-sm font-medium ${
                  verifyResult === 'match'
                    ? 'text-green-800 dark:text-green-200'
                    : 'text-red-800 dark:text-red-200'
                }`}
              >
                {output}
              </p>
            </div>
          )}
        </div>
      </TabPanel>
    </div>
  );
}
