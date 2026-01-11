'use client';

/**
 * Floating Section Toolbar
 * Appears when a section is selected
 */

import { Plus, Trash2, Settings } from 'lucide-react';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { useToastStore } from '@/lib/store/toastStore';
import { useState } from 'react';

interface FloatingSectionToolbarProps {
  sectionId: string;
}

export function FloatingSectionToolbar({
  sectionId,
}: FloatingSectionToolbarProps) {
  const { deleteSection, currentResume } = useResumeEditorStore();
  const { addToast } = useToastStore();
  const [showSettings, setShowSettings] = useState(false);

  const section = currentResume?.sections.find((s) => s.id === sectionId);
  if (!section) return null;

  const handleDelete = () => {
    if (window.confirm(`Delete "${section.title}" section?`)) {
      deleteSection(sectionId);
      addToast('Section deleted', 'success');
    }
  };

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50">
      <div className="bg-slate-900 text-white rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-2 border border-slate-700">
        <span className="text-sm font-medium mr-2">{section.title}</span>

        <div className="h-6 w-px bg-slate-700" />

        <button
          onClick={handleDelete}
          className="p-2 hover:bg-red-500/20 rounded-lg transition-colors flex items-center gap-2 text-sm"
          title="Delete section"
        >
          <Trash2 size={16} />
          <span>Delete</span>
        </button>

        <button
          onClick={() => setShowSettings(!showSettings)}
          className="p-2 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-2 text-sm"
          title="Section settings"
        >
          <Settings size={16} />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );
}
