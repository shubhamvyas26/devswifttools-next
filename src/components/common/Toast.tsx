/**
 * Toast Notification Component
 * Individual toast message with animations
 */

'use client';

import { useEffect, useState } from 'react';
import { X, CheckCircle, XCircle, Info, AlertTriangle } from 'lucide-react';
import { Toast as ToastType, useToastStore } from '@/lib/store/toastStore';

interface ToastProps {
  toast: ToastType;
}

export function Toast({ toast }: ToastProps) {
  const { removeToast } = useToastStore();
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Trigger exit animation before removal
    if (toast.duration && toast.duration > 0) {
      const exitTimer = setTimeout(() => {
        setIsExiting(true);
      }, toast.duration - 300); // Start exit animation 300ms before removal

      return () => clearTimeout(exitTimer);
    }
  }, [toast.duration]);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      removeToast(toast.id);
    }, 300);
  };

  const getIcon = () => {
    switch (toast.type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'info':
        return <Info className="w-5 h-5 text-blue-500" />;
      default:
        return <CheckCircle className="w-5 h-5 text-green-500" />;
    }
  };

  const getStyles = () => {
    switch (toast.type) {
      case 'success':
        return 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
      case 'error':
        return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      case 'warning':
        return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
      case 'info':
        return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
      default:
        return 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
    }
  };

  const getTextStyles = () => {
    switch (toast.type) {
      case 'success':
        return 'text-green-800 dark:text-green-200';
      case 'error':
        return 'text-red-800 dark:text-red-200';
      case 'warning':
        return 'text-yellow-800 dark:text-yellow-200';
      case 'info':
        return 'text-blue-800 dark:text-blue-200';
      default:
        return 'text-green-800 dark:text-green-200';
    }
  };

  return (
    <div
      className={`
        flex items-center gap-3 p-4 rounded-xl border shadow-lg backdrop-blur-xl
        ${getStyles()}
        ${isExiting ? 'animate-slide-out-right' : 'animate-slide-in-right'}
        transition-all duration-300
        min-w-75 max-w-100
      `}
    >
      {/* Icon */}
      <div className="shrink-0 mt-0.5">
        {getIcon()}
      </div>

      {/* Message */}
      <p className={`flex-1 text-sm font-medium ${getTextStyles()}`}>
        {toast.message}
      </p>

      {/* Close Button */}
      <button
        onClick={handleClose}
        className={`
          shrink-0 p-1 rounded-lg transition-colors
          ${toast.type === 'success' ? 'hover:bg-green-100 dark:hover:bg-green-900/40' : ''}
          ${toast.type === 'error' ? 'hover:bg-red-100 dark:hover:bg-red-900/40' : ''}
          ${toast.type === 'warning' ? 'hover:bg-yellow-100 dark:hover:bg-yellow-900/40' : ''}
          ${toast.type === 'info' ? 'hover:bg-blue-100 dark:hover:bg-blue-900/40' : ''}
        `}
        aria-label="Close notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
