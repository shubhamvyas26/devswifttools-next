'use client';

/**
 * Professional Summary Editor Component
 * Edit professional summary/objective
 */

import { useResumeStore } from '@/lib/store/resumeStore';

export function SummaryEditor() {
  const { resumes, currentResumeId, updateSummary } = useResumeStore();
  const currentResume = resumes.find((r) => r.id === currentResumeId);

  if (!currentResume) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
        Professional Summary
      </h3>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Write a brief summary of your professional background and career objectives
        </label>
        <textarea
          value={currentResume.summary}
          onChange={(e) => updateSummary(e.target.value)}
          rows={5}
          className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg
            bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100
            focus:outline-none focus:ring-2 focus:ring-indigo-500
            resize-none"
          placeholder="Experienced professional with expertise in..."
        />
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          2-3 sentences highlighting your key strengths and career goals
        </p>
      </div>
    </div>
  );
}
