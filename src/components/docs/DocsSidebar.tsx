import React from 'react';
import { ChevronRight } from 'lucide-react';
import { TOOL_CATEGORIES, getToolsByCategory } from '@/data/tools.registry';

interface DocsSidebarProps {
  activeSection?: string;
}

/**
 * Static server-side table of contents for documentation
 * All categories are expanded by default for better SEO and accessibility
 */
export const DocsSidebar: React.FC<DocsSidebarProps> = ({ activeSection }) => {
  const toolsByCategory = getToolsByCategory();

  return (
    <aside className="sticky top-14 max-h-[calc(100vh-55px)] h-full overflow-y-auto border-r border-slate-200/60 dark:border-white/15">
      <nav className="space-y-6 py-8">
        {/* Introduction */}
        <div>
          <a
            href="#introduction"
            className="block text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
          >
            Introduction
          </a>
        </div>

        {/* Tool Categories */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Tools
          </h3>

          {Object.entries(TOOL_CATEGORIES).map(([categoryId, category]) => {
            const tools = toolsByCategory[categoryId as keyof typeof toolsByCategory];
            if (!tools || tools.length === 0) return null;

            return (
              <div key={categoryId} className="space-y-2">
                {/* Category Header - Always visible */}
                <div className="flex items-center gap-2">
                  <ChevronRight
                    size={14}
                    className="text-gray-400 rotate-90"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {category.title}
                  </span>
                </div>

                {/* Tool List - Always expanded for static rendering */}
                <ul className="ml-5 space-y-1.5 border-l border-slate-200/60 dark:border-white/15 pl-3">
                  {tools.map((tool) => (
                    <li key={tool.id}>
                      <a
                        href={`#${tool.id}`}
                        className={`block text-sm transition-colors ${
                          activeSection === tool.id
                            ? 'text-indigo-600 dark:text-indigo-400 font-medium'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        {tool.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </nav>
    </aside>
  );
};
