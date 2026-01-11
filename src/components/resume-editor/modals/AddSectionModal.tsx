'use client';

/**
 * Add Section Modal
 * Allows users to add default and extra sections
 */

import { X } from 'lucide-react';
import { SECTION_METADATA } from '@/lib/resume-editor/sectionConfig';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { useToastStore } from '@/lib/store/toastStore';
import type { SectionType } from '@/types/resume-editor';
import * as Icons from 'lucide-react';

interface AddSectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddSectionModal({ isOpen, onClose }: AddSectionModalProps) {
  const { addSection, currentResume } = useResumeEditorStore();
  const { addToast } = useToastStore();

  if (!isOpen) return null;

  const existingSectionTypes = new Set(
    currentResume?.sections.map((s) => s.type) || []
  );

  const defaultSections = Object.values(SECTION_METADATA).filter(
    (s) => s.category === 'default'
  );
  const extraSections = Object.values(SECTION_METADATA).filter(
    (s) => s.category === 'extra'
  );

  const handleAddSection = (type: SectionType) => {
    addSection(type);
    addToast(`${SECTION_METADATA[type].name} section added`, 'success');
    onClose();
  };

  const renderSectionCard = (sectionMeta: typeof SECTION_METADATA[SectionType]) => {
    const isAdded = existingSectionTypes.has(sectionMeta.type);
    const IconComponent = (Icons as any)[sectionMeta.icon] || Icons.FileText;

    return (
      <button
        key={sectionMeta.type}
        onClick={() => !isAdded && handleAddSection(sectionMeta.type)}
        disabled={isAdded}
        className={`
          p-4 rounded-xl border-2 text-left transition-all
          ${
            isAdded
              ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 opacity-50 cursor-not-allowed'
              : 'border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 cursor-pointer'
          }
        `}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <IconComponent size={20} />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
              {sectionMeta.name}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {sectionMeta.description}
            </p>
            {isAdded && (
              <span className="text-xs text-green-600 dark:text-green-400 font-medium mt-2 inline-block">
                ✓ Added
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Add Section
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Choose a section to add to your resume
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {/* Default Sections */}
          <div className="mb-8">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
              Default Sections
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {defaultSections.map(renderSectionCard)}
            </div>
          </div>

          {/* Extra Sections */}
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
              Extra Sections
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {extraSections.map(renderSectionCard)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
