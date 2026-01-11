'use client';

import { X, MoveUp, MoveDown } from 'lucide-react';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { useToastStore } from '@/lib/store/toastStore';
import { useState } from 'react';

interface RearrangeSectionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RearrangeSectionsModal({ isOpen, onClose }: RearrangeSectionsModalProps) {
  const { currentResume, reorderSections } = useResumeEditorStore();
  const { addToast } = useToastStore();
  const [sections, setSections] = useState(
    [...(currentResume?.sections || [])].sort((a, b) => a.order - b.order)
  );

  if (!isOpen || !currentResume) return null;

  const moveUp = (index: number) => {
    if (index === 0) return;
    const newSections = [...sections];
    [newSections[index - 1], newSections[index]] = [newSections[index], newSections[index - 1]];
    setSections(newSections);
  };

  const moveDown = (index: number) => {
    if (index === sections.length - 1) return;
    const newSections = [...sections];
    [newSections[index], newSections[index + 1]] = [newSections[index + 1], newSections[index]];
    setSections(newSections);
  };

  const handleSave = () => {
    reorderSections(sections);
    addToast('Sections reordered', 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-2xl font-bold">Rearrange Sections</h2>
            <p className="text-sm text-slate-500 mt-1">
              Drag sections to reorder them
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-2 overflow-y-auto max-h-[calc(90vh-200px)]">
          {sections.map((section, index) => (
            <div
              key={section.id}
              className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
            >
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => moveUp(index)}
                  disabled={index === 0}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded disabled:opacity-30"
                >
                  <MoveUp size={16} />
                </button>
                <button
                  onClick={() => moveDown(index)}
                  disabled={index === sections.length - 1}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded disabled:opacity-30"
                >
                  <MoveDown size={16} />
                </button>
              </div>
              <div className="flex-1">
                <p className="font-medium">{section.title}</p>
                <p className="text-sm text-slate-500">{section.type}</p>
              </div>
              <span className="text-sm text-slate-400">#{index + 1}</span>
            </div>
          ))}
        </div>

        <div className="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Save Order
          </button>
        </div>
      </div>
    </div>
  );
}
