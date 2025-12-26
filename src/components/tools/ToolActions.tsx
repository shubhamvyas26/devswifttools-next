'use client';

/**
 * ToolActions Component
 * Action buttons for tool operations
 */

import { LucideIcon } from 'lucide-react';

export interface ToolAction {
  label: string;
  onClick: () => void;
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}

interface ToolActionsProps {
  actions: ToolAction[];
  className?: string;
}

export function ToolActions({ actions, className = '' }: ToolActionsProps) {
  const getVariantStyles = (variant: ToolAction['variant'] = 'secondary') => {
    switch (variant) {
      case 'primary':
        return 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 dark:border-indigo-500';
      case 'danger':
        return 'bg-red-600 hover:bg-red-700 text-white border-red-600 dark:border-red-500';
      case 'secondary':
      default:
        return 'bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border-slate-200/60 dark:border-white/15 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800';
    }
  };

  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {actions.map((action, index) => {
        const Icon = action.icon;
        return (
          <button
            key={index}
            onClick={action.onClick}
            disabled={action.disabled}
            className={`
              flex items-center gap-2 py-1.5 px-3
              font-medium text-sm
              border rounded-lg
              transition-all duration-200
              disabled:opacity-50 disabled:cursor-not-allowed
              ${getVariantStyles(action.variant)}
            `}
          >
            {Icon && <Icon className="w-4 h-4" />}
            {action.label}
          </button>
        );
      })}
    </div>
  );
}
