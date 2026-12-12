/**
 * Toast Container
 * Renders all active toast notifications in the bottom-right corner
 */

'use client';

import { useEffect, useRef } from 'react';
import { useToastStore } from '@/lib/store/toastStore';
import { Toast } from './Toast';

export function ToastContainer() {
  const { toasts } = useToastStore();
  const box = useRef<HTMLDivElement>(null);

  // a manual popover sits in the top layer, so toasts stay visible above an open modal (the settings dialog)
  useEffect(() => {
    const el = box.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }, [toasts.length]);

  if (toasts.length === 0) return null;

  return (
    <div ref={box} popover="manual" className="fixed flex flex-col gap-3 pointer-events-none"
      style={{ inset: 'auto 16px 16px auto', margin: 0, padding: 0, border: 0, background: 'transparent', overflow: 'visible', zIndex: 9999 }}>
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <Toast toast={toast} />
        </div>
      ))}
    </div>
  );
}
