'use client';
import { useEffect, useRef } from 'react';
import { markRead } from '@/lib/learn/read';
import { useRead } from './useRead';

/** Placed at the end of an article: reaching it marks the article read. Shows the state once read. */
export default function ReadMarker({ path }: { path: string }) {
  const el = useRef<HTMLParagraphElement>(null);
  const read = useRead();
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { markRead(path); io.disconnect(); } });
    io.observe(node);
    return () => io.disconnect();
  }, [path]);
  return (
    <p ref={el} className="read-mark" aria-live="polite">
      {read[path] ? '✓ Marked as read' : ''}
    </p>
  );
}
