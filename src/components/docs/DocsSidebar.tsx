import React from 'react';
import { TOOL_CATEGORIES, getToolsByCategory } from '@/data/tools.registry';

/** Static table of contents: every category expanded, so it renders on the server and reads without JS. */
export const DocsSidebar: React.FC = () => {
  const toolsByCategory = getToolsByCategory();

  return (
    <nav className="side" aria-label="Documentation">
      <ul><li><a href="#introduction">Introduction</a></li></ul>
      {Object.entries(TOOL_CATEGORIES).map(([categoryId, category]) => {
        const tools = toolsByCategory[categoryId as keyof typeof toolsByCategory];
        if (!tools || tools.length === 0) return null;
        return (
          <div key={categoryId}>
            <h4>{category.title}</h4>
            <ul>
              {tools.map(tool => (
                <li key={tool.id}><a href={`#${tool.id}`}>{tool.shortName || tool.name}</a></li>
              ))}
            </ul>
          </div>
        );
      })}
      <ul style={{ marginTop: 22 }}><li><a href="#help">Getting help</a></li></ul>
    </nav>
  );
};
