'use client';

/**
 * ToolActions: the action buttons that sit in a Workbench bar.
 * primary → white, secondary → quiet outline, danger → quiet until hovered.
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
  return (
    <div className={`wb-group ${className}`}>
      {actions.map(({ label, onClick, icon: Icon, variant = 'secondary', disabled }) => (
        <button
          key={label}
          type="button"
          onClick={onClick}
          disabled={disabled}
          className={`wb-btn${variant === 'primary' ? ' primary' : variant === 'danger' ? ' ghost' : ''}`}
        >
          {Icon && <Icon aria-hidden="true" />}
          {label}
        </button>
      ))}
    </div>
  );
}
