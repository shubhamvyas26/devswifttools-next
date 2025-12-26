'use client';

import { useState, useMemo } from 'react';
import { Search, Copy, Check } from 'lucide-react';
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
    <div className="h-full flex flex-col bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border-l border-slate-200/60 dark:border-white/15">
      {/* Header */}
      <div className="p-4 border-b border-slate-200/60 dark:border-white/15">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
          Placeholders
        </h3>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search placeholders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm
              bg-white dark:bg-gray-800
              border border-slate-200/60 dark:border-white/15
              rounded-lg
              text-gray-900 dark:text-gray-100
              placeholder-gray-400 dark:placeholder-gray-500
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400"
          />
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
              selectedCategory === 'All'
                ? 'bg-indigo-500 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            All
          </button>
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                selectedCategory === category
                  ? 'bg-indigo-500 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Placeholder List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {filteredFields.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
            No placeholders found
          </p>
        ) : (
          filteredFields.map((field) => (
            <div
              key={field.key}
              className="group p-3 bg-white dark:bg-gray-800/50 border border-slate-200/60 dark:border-white/15 rounded-lg hover:border-indigo-500 dark:hover:border-indigo-400 transition-all"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <code className="text-xs font-mono text-indigo-600 dark:text-indigo-400 break-all">
                    {field.token}
                  </code>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {field.category}
                  </p>
                </div>
                <button
                  onClick={() => handleCopy(field.token)}
                  className="shrink-0 p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  title="Copy token"
                >
                  {copiedToken === field.token ? (
                    <Check className="w-4 h-4 text-green-600 dark:text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300" />
                  )}
                </button>
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400 font-mono bg-gray-50 dark:bg-gray-900/50 px-2 py-1 rounded">
                <span className="text-gray-400 dark:text-gray-500">Sample: </span>
                {field.sample}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Stats */}
      <div className="p-4 border-t border-slate-200/60 dark:border-white/15">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          Showing {filteredFields.length} of {schemaFields.length} placeholders
        </p>
      </div>
    </div>
  );
}
