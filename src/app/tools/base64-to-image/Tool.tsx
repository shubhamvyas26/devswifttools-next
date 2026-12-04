'use client';

/**
 * Base64 to Image Converter
 * Decode Base64 strings to images
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { Workbench } from "@/components/tools/Workbench";
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Image as ImageIcon, RotateCcw, Download } from 'lucide-react';
import { EditorPanel } from '@/components/formatters/EditorLayout';

export default function Base64ToImagePage() {
  const [input, setInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');

  const convertToImage = () => {
    try {
      setError('');

      // Remove data URL prefix if present
      const base64String = input.trim();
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
    <>
      <ToolHeader
        title="Base64 to Image Converter"
        description="Decode Base64 encoded strings to display and download images"
      />

      <Workbench bar={<ToolActions actions={actions} />}>
        <ToolInput
          value={input}
          onChange={setInput}
          label="Base64 Input"
          placeholder="data:image/png;base64,iVBORw0KGgoAAAANS..."
        />
        <EditorPanel
          title="Image Preview"
          codeSnippet={
            error ? (
              <div className="problem" role="alert"><b>This isn&apos;t a decodable image.</b><p>{error}</p></div>
            ) : imageUrl ? (
              <div className="pane-empty">
                {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL decoded in the browser, not an optimisable asset */}
                <img src={imageUrl} alt="Decoded image" className="fresh" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 8, background: "repeating-conic-gradient(#1a1d23 0 25%,#13151a 0 50%) 0 0/16px 16px" }} />
              </div>
            ) : (
              <div className="pane-empty">Paste Base64 on the left; the image previews here.</div>
            )
          }
        />
      </Workbench>
    </>
  );
}
