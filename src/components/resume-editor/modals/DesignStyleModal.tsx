'use client';

import { X } from 'lucide-react';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { useToastStore } from '@/lib/store/toastStore';

interface DesignStyleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FONT_FAMILIES = ['Inter', 'Roboto', 'Poppins', 'Lato', 'Merriweather'];
const COLORS = [
  { name: 'Indigo', value: '#4F46E5' },
  { name: 'Violet', value: '#7C3AED' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Pink', value: '#EC4899' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Gray', value: '#1F2937' },
];

export function DesignStyleModal({ isOpen, onClose }: DesignStyleModalProps) {
  const { currentResume, updateDesign } = useResumeEditorStore();
  const { addToast } = useToastStore();

  if (!isOpen || !currentResume) return null;

  const { design } = currentResume;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-2xl font-bold">Design & Style</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {/* Font Family */}
          <div>
            <label className="block text-sm font-medium mb-2">Font Family</label>
            <div className="grid grid-cols-3 gap-2">
              {FONT_FAMILIES.map((font) => (
                <button
                  key={font}
                  onClick={() => {
                    updateDesign({ fontFamily: font as any });
                    addToast(`Font changed to ${font}`, 'success');
                  }}
                  className={`px-4 py-2 rounded-lg border-2 transition-all ${
                    design.fontFamily === font
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                  style={{ fontFamily: font }}
                >
                  {font}
                </button>
              ))}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <label className="block text-sm font-medium mb-2">Accent Color</label>
            <div className="grid grid-cols-6 gap-3">
              {COLORS.map((color) => (
                <button
                  key={color.value}
                  onClick={() => {
                    updateDesign({ accentColor: color.value });
                    addToast(`Color changed to ${color.name}`, 'success');
                  }}
                  className={`aspect-square rounded-lg border-2 ${
                    design.accentColor === color.value
                      ? 'border-slate-900 dark:border-white scale-110'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color.value }}
                  title={color.name}
                />
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div>
            <label className="block text-sm font-medium mb-2">Name Size: {design.fontSize.name}px</label>
            <input
              type="range"
              min="24"
              max="48"
              value={design.fontSize.name}
              onChange={(e) =>
                updateDesign({
                  fontSize: { ...design.fontSize, name: parseInt(e.target.value) },
                })
              }
              className="w-full"
            />
          </div>

          {/* Section Spacing */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Section Spacing: {design.sectionSpacing}px
            </label>
            <input
              type="range"
              min="12"
              max="48"
              value={design.sectionSpacing}
              onChange={(e) =>
                updateDesign({ sectionSpacing: parseInt(e.target.value) })
              }
              className="w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
