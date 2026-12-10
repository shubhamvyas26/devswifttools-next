'use client';

import { useState, useMemo } from 'react';
import { schemaFields, categories, getFieldsByCategory, searchFields } from '@/data/schemaFields';

interface PlaceholderSidebarProps {
  onInsert?: (token: string) => void;
}

export function PlaceholderSidebar({ onInsert }: PlaceholderSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Filter fields based on search and category
  const filteredFields = useMemo(() => {
    let fields = schemaFields;

    // Filter by category
    if (selectedCategory !== 'All') {
      fields = getFieldsByCategory(selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      fields = searchFields(searchQuery);
    }

    return fields;
  }, [searchQuery, selectedCategory]);

  const handleCopy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <>
      <div className="pane-head"><b>Placeholders</b><span className="meta">{filteredFields.length} / {schemaFields.length}</span></div>
      <div style={{ display: 'grid', gap: 8, padding: 10, borderBottom: '1px solid var(--line)' }}>
        <input className="ctl" type="search" placeholder="Search placeholders…" aria-label="Search placeholders" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        <select className="ctl" aria-label="Placeholder category" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
          <option value="All">All categories</option>
          {categories.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </div>
      <ul className="tokens" aria-label={onInsert ? 'Placeholder tokens. Click one to insert it at the cursor.' : 'Placeholder tokens. Click one to copy it.'}>
        {filteredFields.length === 0 ? (
          <li className="pane-empty">No placeholder matches.</li>
        ) : filteredFields.map((field) => (
          <li key={field.key}>
            <button type="button" onClick={() => (onInsert ? onInsert(field.token) : handleCopy(field.token))} title={`Sample: ${field.sample}`}>
              <span>{field.token}</span>
              <small>{copiedToken === field.token ? 'Copied' : field.sample}</small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
