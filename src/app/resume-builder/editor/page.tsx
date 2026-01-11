'use client';

/**
 * Resume Builder - Editor Console
 * Professional-grade resume builder with full interactivity
 */

import { useEffect, useState } from 'react';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { LeftActionPanel } from '@/components/resume-editor/LeftActionPanel';
import { ResumePreviewCanvas } from '@/components/resume-editor/ResumePreviewCanvas';
import { AddSectionModal } from '@/components/resume-editor/modals/AddSectionModal';
import { RearrangeSectionsModal } from '@/components/resume-editor/modals/RearrangeSectionsModal';
import { TemplatesModal } from '@/components/resume-editor/modals/TemplatesModal';
import { DesignStyleModal } from '@/components/resume-editor/modals/DesignStyleModal';
import { useToastStore } from '@/lib/store/toastStore';

export default function ResumeEditorPage() {
  const { currentResume, createNewResume } = useResumeEditorStore();
  const { addToast } = useToastStore();
  const [mounted, setMounted] = useState(false);

  // Modals state
  const [showAddSection, setShowAddSection] = useState(false);
  const [showRearrange, setShowRearrange] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showDesign, setShowDesign] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Create initial resume if none exists
    if (!currentResume) {
      createNewResume();
      addToast('Welcome to Resume Builder!', 'info');
    }
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { undo, redo } = useResumeEditorStore.getState();

      // Cmd/Ctrl + Z for undo
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        addToast('Undo', 'info');
      }

      // Cmd/Ctrl + Shift + Z for redo
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'z') {
        e.preventDefault();
        redo();
        addToast('Redo', 'info');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addToast]);

  if (!mounted || !currentResume) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-50 dark:bg-slate-900 overflow-hidden flex">
      {/* Left Action Panel - Sticky */}
      <LeftActionPanel
        onAddSection={() => setShowAddSection(true)}
        onRearrange={() => setShowRearrange(true)}
        onTemplates={() => setShowTemplates(true)}
        onDesign={() => setShowDesign(true)}
      />

      {/* Main Preview Canvas - Scrollable */}
      <div className="flex-1 overflow-y-auto">
        <ResumePreviewCanvas />
      </div>

      {/* Modals */}
      <AddSectionModal
        isOpen={showAddSection}
        onClose={() => setShowAddSection(false)}
      />

      <RearrangeSectionsModal
        isOpen={showRearrange}
        onClose={() => setShowRearrange(false)}
      />

      <TemplatesModal
        isOpen={showTemplates}
        onClose={() => setShowTemplates(false)}
      />

      <DesignStyleModal
        isOpen={showDesign}
        onClose={() => setShowDesign(false)}
      />
    </div>
  );
}
