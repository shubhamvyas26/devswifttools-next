'use client';

/**
 * JSON to CSV Converter
 * Convert JSON arrays to CSV format
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { FileSpreadsheet, RotateCcw } from 'lucide-react';

export default function JsonToCsvPage() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');

  const convertToCsv = () => {
    try {
      const data = JSON.parse(input);

      if (!Array.isArray(data) || data.length === 0) {
        setOutput('Error: Input must be a non-empty JSON array');
        return;
      }

      // Get all unique keys from all objects
      const allKeys = new Set<string>();
      data.forEach(obj => {
        if (typeof obj === 'object' && obj !== null) {
          Object.keys(obj).forEach(key => allKeys.add(key));
        }
      });

      const headers = Array.from(allKeys);

      // Create CSV header row
      const csvRows = [headers.map(escapeCSV).join(',')];

      // Create CSV data rows
      data.forEach(obj => {
        const row = headers.map(header => {
          const value = obj[header];
          if (value === undefined || value === null) return '';
          if (typeof value === 'object') return escapeCSV(JSON.stringify(value));
          return escapeCSV(String(value));
        });
        csvRows.push(row.join(','));
      });

      setOutput(csvRows.join('\n'));
    } catch (error) {
      setOutput(`Error: ${error instanceof Error ? error.message : 'Invalid JSON'}`);
    }
  };

  const escapeCSV = (value: string): string => {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const reset = () => {
    setInput('');
    setOutput('');
  };

  const actions: ToolAction[] = [
    {
      label: 'Convert',
      onClick: convertToCsv,
      icon: FileSpreadsheet,
      variant: 'primary',
      disabled: !input.trim(),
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
        title="JSON to CSV Converter"
        description="Convert JSON arrays to CSV format for spreadsheet applications"
      />

      <ToolActions actions={actions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolInput
          value={input}
          onChange={setInput}
          label="JSON Input"
          placeholder='[{"name": "John", "age": 30}, {"name": "Jane", "age": 25}]'
        />

        <ToolOutput
          value={output}
          label="CSV Output"
          placeholder="CSV data will appear here..."
        />
      </div>
    </div>
  );
}
