'use client';

/**
 * Resume Builder - Main Page
 * Complete resume builder with live preview and PDF export
 */

import { useEffect, useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { createBlankResume } from '@/lib/resume/resumeHelpers';
import { useToastStore } from '@/lib/store/toastStore';
import {
  FileText,
  Plus,
  Download,
  Upload,
  Save,
  Trash2,
  Copy,
} from 'lucide-react';
import type { Resume } from '@/types/resume';
import { PersonalInfoEditor } from '@/components/resume/PersonalInfoEditor';
import { SummaryEditor } from '@/components/resume/SummaryEditor';
import { ProfessionalTemplate } from '@/components/resume/templates/ProfessionalTemplate';

export default function ResumeBuilderPage() {
  const {
    resumes,
    currentResumeId,
    addResume,
    setCurrentResume,
    deleteResume,
  } = useResumeStore();
  const { addToast } = useToastStore();
  const [mounted, setMounted] = useState(false);

  const currentResume = resumes.find((r) => r.id === currentResumeId);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);

    // Create default resume if none exist
    if (resumes.length === 0) {
      const defaultResume = createBlankResume('My First Resume');
      addResume(defaultResume);
      addToast('Welcome to Resume Builder! Created your first resume.', 'info');
    }
  }, []);

  const handleNewResume = () => {
    const newResume = createBlankResume(`Resume ${resumes.length + 1}`);
    addResume(newResume);
    addToast('New resume created successfully', 'success');
  };

  const handleDuplicateResume = () => {
    if (!currentResume) return;

    const duplicatedResume: Resume = {
      ...currentResume,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: `${currentResume.name} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    addResume(duplicatedResume);
    addToast('Resume duplicated successfully', 'success');
  };

  const handleDeleteResume = () => {
    if (!currentResume) return;
    if (resumes.length === 1) {
      addToast('Cannot delete the last resume', 'warning');
      return;
    }

    if (
      window.confirm(
        `Are you sure you want to delete "${currentResume.name}"? This action cannot be undone.`
      )
    ) {
      deleteResume(currentResume.id);
      addToast('Resume deleted successfully', 'success');
    }
  };

  const handleExportJSON = () => {
    if (!currentResume) return;

    const dataStr = JSON.stringify(currentResume, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentResume.name.replace(/\s+/g, '_')}.json`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('Resume exported as JSON', 'success');
  };

  const handleImportJSON = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const importedResume = JSON.parse(text) as Resume;

        // Validate basic structure
        if (!importedResume.id || !importedResume.personal || !importedResume.sections) {
          throw new Error('Invalid resume format');
        }

        // Generate new ID to avoid conflicts
        importedResume.id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        importedResume.createdAt = new Date().toISOString();
        importedResume.updatedAt = new Date().toISOString();

        addResume(importedResume);
        addToast('Resume imported successfully', 'success');
      } catch (error) {
        addToast('Failed to import resume. Invalid file format.', 'error');
      }
    };
    input.click();
  };

  if (!mounted) {
    return null;
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-gray-900">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                Resume Builder
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Create professional resumes with live preview and PDF export
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNewResume}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                New Resume
              </button>

              <button
                onClick={handleDuplicateResume}
                disabled={!currentResume}
                className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-slate-200 dark:border-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Copy className="w-4 h-4" />
                Duplicate
              </button>

              <button
                onClick={handleExportJSON}
                disabled={!currentResume}
                className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-slate-200 dark:border-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>

              <button
                onClick={handleImportJSON}
                className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-slate-200 dark:border-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm font-medium"
              >
                <Upload className="w-4 h-4" />
                Import JSON
              </button>

              <button
                onClick={handleDeleteResume}
                disabled={!currentResume || resumes.length === 1}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>

          {/* Resume Selector */}
          {resumes.length > 0 && (
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-gray-500" />
              <select
                value={currentResumeId || ''}
                onChange={(e) => setCurrentResume(e.target.value)}
                className="flex-1 max-w-md px-4 py-2 font-medium text-sm
                  bg-white dark:bg-gray-800
                  border border-slate-200 dark:border-slate-700
                  rounded-lg
                  text-gray-900 dark:text-gray-100
                  focus:outline-none focus:ring-2 focus:ring-indigo-500
                  transition-all"
              >
                {resumes.map((resume) => (
                  <option key={resume.id} value={resume.id}>
                    {resume.name} - {new Date(resume.updatedAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
              <span className="text-sm text-gray-500">
                {resumes.length} resume{resumes.length !== 1 ? 's' : ''}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {currentResume ? (
          <div className="h-full grid grid-cols-1 lg:grid-cols-2 gap-0">
            {/* Editor Section */}
            <div className="border-r border-slate-200 dark:border-slate-700 overflow-y-auto bg-gray-50 dark:bg-gray-900">
              <div className="p-6 space-y-6">
                {/* Personal Information */}
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                  <PersonalInfoEditor />
                </div>

                {/* Professional Summary */}
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                  <SummaryEditor />
                </div>

                {/* Sections - Coming Soon */}
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                    Resume Sections
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Section management (add/edit/reorder experience, education, skills, etc.) will be available here.
                  </p>
                </div>
              </div>
            </div>

            {/* Preview Section */}
            <div className="overflow-y-auto bg-gray-100 dark:bg-gray-950">
              <div className="p-6">
                <div className="shadow-2xl max-w-[210mm] mx-auto">
                  <ProfessionalTemplate resume={currentResume} />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 dark:text-gray-400">
                No resume selected. Create a new resume to get started.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
