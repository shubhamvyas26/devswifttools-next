'use client';

/**
 * Array Entry Controls
 * Add and Delete buttons for array-based sections
 */

import { Plus, Trash2 } from 'lucide-react';

interface ArrayEntryControlsProps {
  onAdd: () => void;
  onDelete?: () => void;
  addLabel?: string;
  showDelete?: boolean;
}

export function ArrayEntryControls({
  onAdd,
  onDelete,
  addLabel = 'Add Entry',
  showDelete = true,
}: ArrayEntryControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onAdd}
        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
      >
        <Plus size={16} />
        {addLabel}
      </button>
    </div>
  );
}

interface DeleteButtonProps {
  onDelete: () => void;
}

export function DeleteButton({ onDelete }: DeleteButtonProps) {
  return (
    <button
      onClick={onDelete}
      className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
      title="Delete"
    >
      <Trash2 size={16} />
    </button>
  );
}
