'use client';
import { useEffect, useRef } from 'react';
import { markRead } from '@/lib/learn/read';
import ReadToggle from '@/components/learn/ReadToggle';

/** Placed at the end of an article: reaching it marks the article read, and the toggle lets the reader undo it. */
export default function ReadMarker({ path }: { path: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { markRead(path); io.disconnect(); } });
    io.observe(node);
    return () => io.disconnect();
  }, [path]);
  return <div ref={el} className="read-mark"><ReadToggle path={path} /></div>;
}
