'use client';

/**
 * Left Action Panel - Sticky Sidebar
 * Contains all main editor actions
 */

import {
  Undo,
  Redo,
  Plus,
  Move,
  Layout,
  Palette,
  Download,
  Save,
} from 'lucide-react';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { useToastStore } from '@/lib/store/toastStore';

interface LeftActionPanelProps {
  onAddSection: () => void;
  onRearrange: () => void;
  onTemplates: () => void;
  onDesign: () => void;
}

export function LeftActionPanel({
  onAddSection,
  onRearrange,
  onTemplates,
  onDesign,
}: LeftActionPanelProps) {
  const { undo, redo, historyIndex, history, currentResume } =
    useResumeEditorStore();
  const { addToast } = useToastStore();

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleDownloadPDF = () => {
    // TODO: Implement PDF export
    addToast('PDF export coming soon!', 'info');
  };

  const handleSave = () => {
    addToast('Resume auto-saved', 'success');
  };

  const actions = [
    {
      icon: Undo,
      label: 'Undo',
      onClick: () => {
        undo();
        addToast('Undo', 'info');
      },
      disabled: !canUndo,
      shortcut: '⌘Z',
    },
    {
      icon: Redo,
      label: 'Redo',
      onClick: () => {
        redo();
        addToast('Redo', 'info');
      },
      disabled: !canRedo,
      shortcut: '⌘⇧Z',
    },
    { divider: true },
    {
      icon: Plus,
      label: 'Add Section',
      onClick: onAddSection,
      disabled: false,
    },
    {
      icon: Move,
      label: 'Rearrange',
      onClick: onRearrange,
      disabled: false,
    },
    { divider: true },
    {
      icon: Layout,
      label: 'Templates',
      onClick: onTemplates,
      disabled: false,
    },
    {
      icon: Palette,
      label: 'Design & Style',
      onClick: onDesign,
      disabled: false,
    },
    { divider: true },
    {
      icon: Download,
      label: 'Download PDF',
      onClick: handleDownloadPDF,
      disabled: false,
      highlight: true,
    },
  ];

  return (
    <div className="w-20 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 flex flex-col items-center py-6 gap-2">
      {/* Logo/Title */}
      <div className="mb-4 px-3 py-2 text-center">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg mb-2">
          R
        </div>
        <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
          EDITOR
        </p>
      </div>

      {/* Actions */}
      <div className="flex-1 flex flex-col gap-1 w-full px-2">
        {actions.map((action, index) => {
          if ('divider' in action && action.divider) {
            return (
              <div
                key={`divider-${index}`}
                className="h-px bg-slate-200 dark:bg-slate-700 my-2"
              />
            );
          }

          const Icon = action.icon!;
          const isHighlight = 'highlight' in action && action.highlight;

          return (
            <button
              key={action.label}
              onClick={action.onClick}
              disabled={action.disabled}
              title={`${action.label}${action.shortcut ? ` (${action.shortcut})` : ''}`}
              className={`
                group relative w-full h-14 rounded-xl flex flex-col items-center justify-center gap-1
                transition-all duration-200
                ${
                  action.disabled
                    ? 'opacity-40 cursor-not-allowed'
                    : isHighlight
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700 hover:scale-105 shadow-lg shadow-indigo-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400'
                }
              `}
            >
              <Icon size={20} />
              <span className="text-[9px] font-medium uppercase tracking-wide">
                {action.label?.split(' ')[0] || ''}
              </span>

              {/* Tooltip */}
              {!action.disabled && (
                <div className="absolute left-full ml-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 pointer-events-none">
                  {action.label}
                  {action.shortcut && (
                    <span className="ml-2 text-slate-400">{action.shortcut}</span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Save Indicator */}
      <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700 w-full px-2">
        <button
          onClick={handleSave}
          className="w-full h-12 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          title="Auto-saved"
        >
          <Save size={18} />
          <span className="text-[9px] font-medium">SAVED</span>
        </button>
      </div>
    </div>
  );
}
