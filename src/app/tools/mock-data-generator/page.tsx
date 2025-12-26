'use client';

/**
 * Mock Data Generator
 * Generate realistic mock data for testing
 */

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { Database, RefreshCw } from 'lucide-react';

export default function MockDataGeneratorPage() {
  const [output, setOutput] = useState('');
  const [count, setCount] = useState(5);
  const [dataType, setDataType] = useState<'users' | 'products' | 'posts'>('users');

  const firstNames = ['John', 'Jane', 'Alex', 'Emily', 'Michael', 'Sarah', 'David', 'Lisa'];
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis'];
  const domains = ['gmail.com', 'yahoo.com', 'outlook.com', 'example.com'];
  const productNames = ['Laptop', 'Phone', 'Tablet', 'Monitor', 'Keyboard', 'Mouse', 'Headphones'];
  const postTitles = [
    'Getting Started with React',
    'Understanding TypeScript',
    'Building REST APIs',
    'Introduction to Next.js',
    'CSS Grid Layout',
  ];

  const randomItem = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const randomNumber = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

  const generateUsers = (n: number) => {
    return Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      firstName: randomItem(firstNames),
      lastName: randomItem(lastNames),
      email: `user${i + 1}@${randomItem(domains)}`,
      age: randomNumber(18, 65),
      isActive: Math.random() > 0.5,
    }));
  };

  const generateProducts = (n: number) => {
    return Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      name: randomItem(productNames),
      price: randomNumber(10, 1000),
      inStock: Math.random() > 0.3,
      category: randomItem(['Electronics', 'Accessories', 'Computers']),
      rating: (Math.random() * 5).toFixed(1),
    }));
  };

  const generatePosts = (n: number) => {
    return Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      title: randomItem(postTitles),
      author: `${randomItem(firstNames)} ${randomItem(lastNames)}`,
      content: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
      views: randomNumber(100, 10000),
      likes: randomNumber(10, 500),
      published: Math.random() > 0.2,
    }));
  };

  const handleGenerate = () => {
    let data;
    switch (dataType) {
      case 'users':
        data = generateUsers(count);
        break;
      case 'products':
        data = generateProducts(count);
        break;
      case 'posts':
        data = generatePosts(count);
        break;
    }
    setOutput(JSON.stringify(data, null, 2));
  };

  const reset = () => {
    setOutput('');
    setCount(5);
    setDataType('users');
  };

  const actions: ToolAction[] = [
    {
      label: 'Generate',
      onClick: handleGenerate,
      icon: Database,
      variant: 'primary',
    },
    {
      label: 'Regenerate',
      onClick: handleGenerate,
      icon: RefreshCw,
      variant: 'secondary',
      disabled: !output,
    },
    {
      label: 'Reset',
      onClick: reset,
      icon: RefreshCw,
      variant: 'secondary',
    },
  ];

  return (
    <div className="flex flex-col h-full p-6 space-y-6">
      <ToolHeader
        title="Mock Data Generator"
        description="Generate realistic mock data for testing and development"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Data Type
          </label>
          <select
            value={dataType}
            onChange={(e) => setDataType(e.target.value as any)}
            className="px-4 py-2 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              transition-all duration-200"
          >
            <option value="users">Users</option>
            <option value="products">Products</option>
            <option value="posts">Posts</option>
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Number of Records
          </label>
          <input
            type="number"
            min="1"
            max="50"
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(50, parseInt(e.target.value) || 1)))}
            className="px-4 py-2 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              transition-all duration-200"
          />
        </div>
      </div>

      <ToolActions actions={actions} />

      <ToolOutput
        value={output}
        label="Generated Data (JSON)"
        placeholder="Click 'Generate' to create mock data..."
        rows={20}
      />
    </div>
  );
}
