'use client';

/**
 * Resume Preview Canvas
 * Interactive, clickable resume preview with multi-page support
 */

import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { EditableSectionRenderer } from './EditableSectionRenderer';
import { FloatingSectionToolbar } from './FloatingSectionToolbar';

export function ResumePreviewCanvas() {
  const { currentResume, selectedSectionId, setSelectedSection } =
    useResumeEditorStore();

  if (!currentResume) return null;

  const { sections, design } = currentResume;

  // Group sections by page
  const sectionsByPage = sections.reduce((acc, section) => {
    if (!acc[section.page]) {
      acc[section.page] = [];
    }
    acc[section.page].push(section);
    return {};
  }, {} as Record<number, typeof sections>);

  // Sort sections by order
  const sortedSections = [...sections].sort((a, b) => a.order - b.order);

  return (
    <div className="min-h-screen py-12 px-6 flex justify-center">
      <div className="max-w-[210mm] w-full">
        {/* Resume Paper */}
        <div
          className="bg-white shadow-2xl rounded-lg overflow-hidden border border-slate-200 relative"
          style={{
            fontFamily: design.fontFamily,
            fontSize: `${design.fontSize.body}px`,
            lineHeight: design.lineHeight,
          }}
        >
          {/* Page 1 */}
          <div
            className="min-h-[297mm] p-12 relative"
            onClick={() => setSelectedSection(null)}
          >
            {sortedSections.map((section) =>
              section.visible ? (
                <div
                  key={section.id}
                  className={`mb-${design.sectionSpacing / 4} cursor-pointer hover:bg-indigo-50/50 transition-colors rounded-lg p-2 -m-2 ${
                    selectedSectionId === section.id
                      ? 'ring-2 ring-indigo-500 bg-indigo-50/50'
                      : ''
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSection(section.id);
                  }}
                >
                  <EditableSectionRenderer section={section} design={design} />
                </div>
              ) : null
            )}
          </div>

          {/* Floating Section Toolbar */}
          {selectedSectionId && (
            <FloatingSectionToolbar sectionId={selectedSectionId} />
          )}
        </div>

        {/* Page Indicator */}
        <div className="mt-4 text-center text-sm text-slate-500">
          Page 1 of 1 • {sections.length} sections
        </div>
      </div>
    </div>
  );
}
