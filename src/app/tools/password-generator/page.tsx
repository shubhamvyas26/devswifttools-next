'use client';

/**
 * Password Generator
 * Generate secure random passwords
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Key, RefreshCw } from 'lucide-react';

export default function PasswordGeneratorPage() {
  const [password, setPassword] = useState('');
  const [length, setLength] = useState(16);
  const [includeUppercase, setIncludeUppercase] = useState(true);
  const [includeLowercase, setIncludeLowercase] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeSymbols, setIncludeSymbols] = useState(true);

  const generatePassword = () => {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    let chars = '';
    if (includeUppercase) chars += uppercase;
    if (includeLowercase) chars += lowercase;
    if (includeNumbers) chars += numbers;
    if (includeSymbols) chars += symbols;

    if (chars === '') {
      setPassword('Error: Select at least one character type');
      return;
    }

    let result = '';
    const charsLength = chars.length;
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * charsLength));
    }

    setPassword(result);
  };

  const reset = () => {
    setPassword('');
    setLength(16);
    setIncludeUppercase(true);
    setIncludeLowercase(true);
    setIncludeNumbers(true);
    setIncludeSymbols(true);
  };

  const actions: ToolAction[] = [
    {
      label: 'Generate',
      onClick: generatePassword,
      icon: Key,
      variant: 'primary',
    },
    {
      label: 'Regenerate',
      onClick: generatePassword,
      icon: RefreshCw,
      variant: 'secondary',
      disabled: !password,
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
        title="Password Generator"
        description="Generate secure random passwords with customizable options"
      />

      {/* Options */}
      <div className="p-6
        bg-white/70 dark:bg-[#030712]/70
        backdrop-blur-xl
        border border-slate-200/60 dark:border-white/15
        rounded-xl space-y-4">

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Password Length: {length}
          </label>
          <input
            type="range"
            min="8"
            max="64"
            value={length}
            onChange={(e) => setLength(parseInt(e.target.value))}
            className="w-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeUppercase}
              onChange={(e) => setIncludeUppercase(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm text-gray-900 dark:text-gray-100">Uppercase (A-Z)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeLowercase}
              onChange={(e) => setIncludeLowercase(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm text-gray-900 dark:text-gray-100">Lowercase (a-z)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeNumbers}
              onChange={(e) => setIncludeNumbers(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm text-gray-900 dark:text-gray-100">Numbers (0-9)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSymbols}
              onChange={(e) => setIncludeSymbols(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm text-gray-900 dark:text-gray-100">Symbols (!@#$...)</span>
          </label>
        </div>
      </div>

      <ToolActions actions={actions} />

      <ToolOutput
        value={password}
        label="Generated Password"
        placeholder="Click 'Generate' to create a password..."
        rows={5}
      />
    </div>
  );
}
