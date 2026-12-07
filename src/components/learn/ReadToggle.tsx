'use client';
import { setRead } from '@/lib/learn/read';
import { useRead } from '@/components/blog/useRead';

export const Tick = ({ size = 14 }: { size?: number }) => (
  <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** "Mark as read" for one lesson; once read it says so and offers undo. State lives in this browser. */
export default function ReadToggle({ path, compact = false, label }: { path: string; compact?: boolean; label?: string }) {
  const read = useRead();
  const on = !!read[path];
  if (compact)
    return (
      <button type="button" className="read-check" aria-pressed={on} aria-label={`${on ? 'Mark as unread' : 'Mark as read'}${label ? `: ${label}` : ''}`} title={on ? 'Read. Click to mark unread' : 'Mark as read'} onClick={() => setRead(path, !on)}>
        <Tick size={12} />
      </button>
    );
  return (
    <button type="button" className="read-toggle" aria-pressed={on} onClick={() => setRead(path, !on)}>
      {on ? <><Tick /> Read<span className="read-undo">Undo</span></> : 'Mark as read'}
    </button>
  );
}
