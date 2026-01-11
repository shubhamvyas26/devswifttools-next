/**
 * Resume Builder - State Management
 * Zustand store with localStorage persistence
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Resume,
  ResumeSection,
  PersonalInfo,
  ResumeState,
} from '@/types/resume';

const STORAGE_KEY = 'devswifttools-resumes';

export const useResumeStore = create<ResumeState>()(
  persist(
    (set, get) => ({
      resumes: [],
      currentResumeId: null,

      addResume: (resume: Resume) => {
        set((state) => ({
          resumes: [...state.resumes, resume],
          currentResumeId: resume.id,
        }));
      },

      updateResume: (id: string, updates: Partial<Resume>) => {
        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === id
              ? { ...resume, ...updates, updatedAt: new Date().toISOString() }
              : resume
          ),
        }));
      },

      deleteResume: (id: string) => {
        set((state) => {
          const newResumes = state.resumes.filter((r) => r.id !== id);
          return {
            resumes: newResumes,
            currentResumeId:
              state.currentResumeId === id
                ? newResumes[0]?.id || null
                : state.currentResumeId,
          };
        });
      },

      setCurrentResume: (id: string) => {
        set({ currentResumeId: id });
      },

      addSection: (section: ResumeSection) => {
        const { currentResumeId, resumes } = get();
        if (!currentResumeId) return;

        const currentResume = resumes.find((r) => r.id === currentResumeId);
        if (!currentResume) return;

        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === currentResumeId
              ? {
                  ...resume,
                  sections: [...resume.sections, section],
                  updatedAt: new Date().toISOString(),
                }
              : resume
          ),
        }));
      },

      updateSection: (sectionId: string, updates: Partial<ResumeSection>) => {
        const { currentResumeId } = get();
        if (!currentResumeId) return;

        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === currentResumeId
              ? {
                  ...resume,
                  sections: resume.sections.map((section) =>
                    section.id === sectionId ? { ...section, ...updates } : section
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : resume
          ),
        }));
      },

      removeSection: (sectionId: string) => {
        const { currentResumeId } = get();
        if (!currentResumeId) return;

        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === currentResumeId
              ? {
                  ...resume,
                  sections: resume.sections.filter((s) => s.id !== sectionId),
                  updatedAt: new Date().toISOString(),
                }
              : resume
          ),
        }));
      },

      reorderSections: (sections: ResumeSection[]) => {
        const { currentResumeId } = get();
        if (!currentResumeId) return;

        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === currentResumeId
              ? {
                  ...resume,
                  sections: sections.map((section, index) => ({
                    ...section,
                    order: index,
                  })),
                  updatedAt: new Date().toISOString(),
                }
              : resume
          ),
        }));
      },

      updatePersonalInfo: (info: Partial<PersonalInfo>) => {
        const { currentResumeId } = get();
        if (!currentResumeId) return;

        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === currentResumeId
              ? {
                  ...resume,
                  personal: { ...resume.personal, ...info },
                  updatedAt: new Date().toISOString(),
                }
              : resume
          ),
        }));
      },

      updateSummary: (summary: string) => {
        const { currentResumeId } = get();
        if (!currentResumeId) return;

        set((state) => ({
          resumes: state.resumes.map((resume) =>
            resume.id === currentResumeId
              ? {
                  ...resume,
                  summary,
                  updatedAt: new Date().toISOString(),
                }
              : resume
          ),
        }));
      },
    }),
    {
      name: STORAGE_KEY,
    }
  )
);
