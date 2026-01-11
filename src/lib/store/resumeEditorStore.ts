/**
 * Resume Editor Store
 * Zustand store with undo/redo, localStorage persistence
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Resume,
  ResumeSection,
  EditorState,
  SectionType,
  TemplateId,
  DesignSettings,
} from '@/types/resume-editor';
import { SECTION_METADATA, generateId } from '../resume-editor/sectionConfig';
import { getTemplate } from '../resume-editor/templates';

const MAX_HISTORY = 50;

interface ResumeEditorStore extends EditorState {
  // Additional state
  isLoading: boolean;

  // Core actions
  createNewResume: () => void;
  loadResume: (resume: Resume) => void;
  updateSectionData: (sectionId: string, data: any) => void;
  updateSectionConfig: (sectionId: string, config: Partial<ResumeSection['config']>) => void;
}

export const useResumeEditorStore = create<ResumeEditorStore>()(
  persist(
    (set, get) => ({
      currentResume: null,
      history: [],
      historyIndex: -1,
      selectedSectionId: null,
      isLoading: false,

      // ========== CREATE/LOAD ==========
      createNewResume: () => {
        const template = getTemplate('professional');
        const now = new Date().toISOString();

        // Create default sections based on template
        const sections: ResumeSection[] = template.defaultSectionOrder.map(
          (type, index) => {
            const metadata = SECTION_METADATA[type];
            return {
              id: generateId(),
              type,
              title: metadata.name,
              visible: true,
              order: index,
              page: 1,
              config: { ...metadata.defaultConfig },
              data: metadata.defaultData,
            };
          }
        );

        const newResume: Resume = {
          id: generateId(),
          name: 'My Resume',
          template: 'professional',
          design: template.defaultDesign,
          sections,
          createdAt: now,
          updatedAt: now,
        };

        set({
          currentResume: newResume,
          history: [newResume],
          historyIndex: 0,
          selectedSectionId: null,
        });
      },

      loadResume: (resume: Resume) => {
        set({
          currentResume: resume,
          history: [resume],
          historyIndex: 0,
          selectedSectionId: null,
        });
      },

      // ========== UNDO/REDO ==========
      saveToHistory: () => {
        const { currentResume, history, historyIndex } = get();
        if (!currentResume) return;

        // Remove any history after current index
        const newHistory = history.slice(0, historyIndex + 1);

        // Add current state to history
        newHistory.push({
          ...currentResume,
          updatedAt: new Date().toISOString(),
        });

        // Limit history size
        if (newHistory.length > MAX_HISTORY) {
          newHistory.shift();
        }

        set({
          history: newHistory,
          historyIndex: newHistory.length - 1,
        });
      },

      undo: () => {
        const { history, historyIndex } = get();
        if (historyIndex > 0) {
          const newIndex = historyIndex - 1;
          set({
            currentResume: history[newIndex],
            historyIndex: newIndex,
          });
        }
      },

      redo: () => {
        const { history, historyIndex } = get();
        if (historyIndex < history.length - 1) {
          const newIndex = historyIndex + 1;
          set({
            currentResume: history[newIndex],
            historyIndex: newIndex,
          });
        }
      },

      // ========== SECTION MANAGEMENT ==========
      addSection: (type: SectionType) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        const metadata = SECTION_METADATA[type];
        const newSection: ResumeSection = {
          id: generateId(),
          type,
          title: metadata.name,
          visible: true,
          order: currentResume.sections.length,
          page: 1,
          config: { ...metadata.defaultConfig },
          data: typeof metadata.defaultData === 'function'
            ? metadata.defaultData()
            : JSON.parse(JSON.stringify(metadata.defaultData)),
        };

        set({
          currentResume: {
            ...currentResume,
            sections: [...currentResume.sections, newSection],
          },
        });
        saveToHistory();
      },

      updateSection: (sectionId: string, updates: Partial<ResumeSection>) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        set({
          currentResume: {
            ...currentResume,
            sections: currentResume.sections.map((section) =>
              section.id === sectionId
                ? { ...section, ...updates }
                : section
            ),
          },
        });
        saveToHistory();
      },

      updateSectionData: (sectionId: string, data: any) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        set({
          currentResume: {
            ...currentResume,
            sections: currentResume.sections.map((section) =>
              section.id === sectionId
                ? { ...section, data }
                : section
            ),
          },
        });
        saveToHistory();
      },

      updateSectionConfig: (sectionId: string, config: Partial<ResumeSection['config']>) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        set({
          currentResume: {
            ...currentResume,
            sections: currentResume.sections.map((section) =>
              section.id === sectionId
                ? { ...section, config: { ...section.config, ...config } }
                : section
            ),
          },
        });
        saveToHistory();
      },

      deleteSection: (sectionId: string) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        set({
          currentResume: {
            ...currentResume,
            sections: currentResume.sections
              .filter((s) => s.id !== sectionId)
              .map((s, index) => ({ ...s, order: index })),
          },
          selectedSectionId: null,
        });
        saveToHistory();
      },

      reorderSections: (sections: ResumeSection[]) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        set({
          currentResume: {
            ...currentResume,
            sections: sections.map((section, index) => ({
              ...section,
              order: index,
            })),
          },
        });
        saveToHistory();
      },

      // ========== TEMPLATE ==========
      changeTemplate: (templateId: TemplateId) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        const template = getTemplate(templateId);

        set({
          currentResume: {
            ...currentResume,
            template: templateId,
            design: template.defaultDesign,
          },
        });
        saveToHistory();
      },

      // ========== DESIGN ==========
      updateDesign: (design: Partial<DesignSettings>) => {
        const { currentResume, saveToHistory } = get();
        if (!currentResume) return;

        set({
          currentResume: {
            ...currentResume,
            design: {
              ...currentResume.design,
              ...design,
            },
          },
        });
        saveToHistory();
      },

      // ========== SELECTION ==========
      setSelectedSection: (sectionId: string | null) => {
        set({ selectedSectionId: sectionId });
      },
    }),
    {
      name: 'resume-editor-storage',
      partialize: (state) => ({
        currentResume: state.currentResume,
        history: state.history.slice(-10), // Only persist last 10 states
        historyIndex: Math.min(state.historyIndex, 9),
      }),
    }
  )
);
