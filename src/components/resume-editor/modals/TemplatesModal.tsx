'use client';

import { X, Check } from 'lucide-react';
import { getAllTemplates } from '@/lib/resume-editor/templates';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { useToastStore } from '@/lib/store/toastStore';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TemplatesModal({ isOpen, onClose }: TemplatesModalProps) {
  const { changeTemplate, currentResume } = useResumeEditorStore();
  const { addToast } = useToastStore();

  if (!isOpen) return null;

  const templates = getAllTemplates();
  const currentTemplate = currentResume?.template;

  const handleSelectTemplate = (templateId: any) => {
    changeTemplate(templateId);
    addToast(`Template changed to ${templateId}`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-2xl font-bold">Choose Template</h2>
            <p className="text-sm text-slate-500 mt-1">
              Select a template for your resume
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {templates.map((template) => (
            <button
              key={template.id}
              onClick={() => handleSelectTemplate(template.id)}
              className={`p-6 rounded-xl border-2 text-left transition-all ${
                currentTemplate === template.id
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                  : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
              }`}
            >
              <div className="aspect-[3/4] bg-slate-100 dark:bg-slate-700 rounded-lg mb-4 flex items-center justify-center">
                <span className="text-4xl">📄</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold">{template.name}</h3>
                {currentTemplate === template.id && (
                  <Check size={20} className="text-indigo-600" />
                )}
              </div>
              <p className="text-sm text-slate-500">{template.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
