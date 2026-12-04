'use client';

/**
 * Tabs: a segmented control (ARIA tabs: arrows, Home, End).
 */

import { useRef, KeyboardEvent } from 'react';
import { LucideIcon } from 'lucide-react';

export interface Tab {
  id: string;
  label: string;
  icon?: LucideIcon;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  className?: string;
  label?: string;
}

export function Tabs({ tabs, activeTab, onTabChange, className = '', label = 'Mode' }: TabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = tabs.length - 1;
    const next = ({ ArrowLeft: i > 0 ? i - 1 : last, ArrowRight: i < last ? i + 1 : 0, Home: 0, End: last } as Record<string, number>)[e.key];
    if (next === undefined) return;
    e.preventDefault();
    refs.current[next]?.focus();
    onTabChange(tabs[next].id);
  };

  return (
    <div role="tablist" aria-label={label} className={`seg ${className}`}>
      {tabs.map(({ id, label, icon: Icon }, i) => (
        <button
          key={id}
          ref={el => { refs.current[i] = el; }}
          type="button"
          role="tab"
          id={`tab-${id}`}
          aria-selected={activeTab === id}
          aria-controls={`tabpanel-${id}`}
          tabIndex={activeTab === id ? 0 : -1}
          onClick={() => onTabChange(id)}
          onKeyDown={e => onKey(e, i)}
        >
          {Icon && <Icon aria-hidden="true" />}
          {label}
        </button>
      ))}
    </div>
  );
}

interface TabPanelProps {
  tabId: string;
  activeTab: string;
  children: React.ReactNode;
  className?: string;
}

export function TabPanel({ tabId, activeTab, children, className = '' }: TabPanelProps) {
  if (activeTab !== tabId) return null;
  return <div role="tabpanel" id={`tabpanel-${tabId}`} aria-labelledby={`tab-${tabId}`} className={className} style={{ display: 'contents' }}>{children}</div>;
}
