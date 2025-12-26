'use client';

/**
 * Base64 to Image Converter
 * Decode Base64 strings to images
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Image as ImageIcon, RotateCcw, Download } from 'lucide-react';

export default function Base64ToImagePage() {
  const [input, setInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');

  const convertToImage = () => {
    try {
      setError('');

      // Remove data URL prefix if present
      let base64String = input.trim();
      if (base64String.startsWith('data:image')) {
        setImageUrl(base64String);
      } else {
        // Add default data URL prefix for PNG
        setImageUrl(`data:image/png;base64,${base64String}`);
      }
    } catch (err) {
      setError(`Error: ${err instanceof Error ? err.message : 'Invalid Base64'}`);
      setImageUrl('');
    }
  };

  const downloadImage = () => {
    if (!imageUrl) return;

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reset = () => {
    setInput('');
    setImageUrl('');
    setError('');
  };

  const actions: ToolAction[] = [
    {
      label: 'Convert',
      onClick: convertToImage,
      icon: ImageIcon,
      variant: 'primary',
      disabled: !input.trim(),
    },
    {
      label: 'Download',
      onClick: downloadImage,
      icon: Download,
      variant: 'secondary',
      disabled: !imageUrl,
    },
    {
      label: 'Reset',
      onClick: reset,
      icon: RotateCcw,
      variant: 'secondary',
    },
  ];

  return (
    <div className="flex flex-col h-full p-6 space-y-6">
      <ToolHeader
        title="Base64 to Image Converter"
        description="Decode Base64 encoded strings to display and download images"
      />

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolInput
          value={input}
          onChange={setInput}
          label="Base64 Input"
          placeholder="data:image/png;base64,iVBORw0KGgoAAAANS..."
          rows={15}
        />

        <div className="flex flex-col">
          <label className="block text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">
            Image Preview
          </label>
          <div className="flex-1 p-4
            bg-white/70 dark:bg-[#030712]/70
            backdrop-blur-xl
            border border-slate-200/60 dark:border-white/15
            rounded-xl
            flex items-center justify-center
            min-h-[300px]">
            {error && (
              <p className="text-red-600 dark:text-red-400">{error}</p>
            )}
            {imageUrl && !error && (
              <img
                src={imageUrl}
                alt="Decoded"
                className="max-w-full max-h-[500px] object-contain rounded-lg"
              />
            )}
            {!imageUrl && !error && (
              <p className="text-gray-400 dark:text-gray-500">
                Image preview will appear here...
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
