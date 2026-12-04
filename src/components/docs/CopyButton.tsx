'use client';

import React from 'react';

interface CopyButtonProps {
  text: string;
  className?: string;
  label?: string;
}

/** Copy-to-clipboard as a quiet text button; isolated as a client component so docs stay server-rendered. */
export const CopyButton: React.FC<CopyButtonProps> = ({ text, className = '', label = 'Copy' }) => {
  const [state, setState] = React.useState<'idle' | 'done' | 'fail'>('idle');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('fail');
    }
    setTimeout(() => setState('idle'), 2000);
  };

  return (
    <button type="button" onClick={handleCopy} className={`wb-btn ${className}`} aria-live="polite">
      {state === 'done' ? 'Copied' : state === 'fail' ? 'Copy blocked' : label}
    </button>
  );
};
