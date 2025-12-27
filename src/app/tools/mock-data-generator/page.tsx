"use client";

/**
 * Mock Data Generator
 * Generate realistic mock data for testing using 100+ predefined templates
 * Powered by schema generation engine
 */

import { useState, useMemo } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolOutput } from "@/components/tools/ToolOutput";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { Database, RefreshCw, Search } from "lucide-react";
import {
  mockDataTemplates,
  categories,
  getTemplatesByCategory,
  searchTemplates,
  type DataTemplate,
} from "@/data/mockDataTemplates";
import { generateFromSchema } from "@/lib/generators/schemaGenerator";

export default function MockDataGeneratorPage() {
  const [output, setOutput] = useState("");
  const [count, setCount] = useState(5);
  const [selectedTemplate, setSelectedTemplate] = useState<string>(
    mockDataTemplates[0].id
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  // Filter templates based on search and category
  const filteredTemplates = useMemo(() => {
    let templates = mockDataTemplates;

    // Filter by category
    if (selectedCategory !== "All") {
      templates = getTemplatesByCategory(selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      templates = searchTemplates(searchQuery);
    }

    return templates;
  }, [searchQuery, selectedCategory]);

  const currentTemplate =
    mockDataTemplates.find((t) => t.id === selectedTemplate) ||
    mockDataTemplates[0];

  const handleGenerate = () => {
    try {
      const template = mockDataTemplates.find((t) => t.id === selectedTemplate);
      if (!template) {
        setOutput("Error: Template not found");
        return;
      }

      // Generate multiple instances using schema generator
      const data: any[] = [];
      for (let i = 0; i < count; i++) {
        const generated = generateFromSchema(template.schema);
        data.push(generated);
      }

      setOutput(JSON.stringify(data, null, 2));
    } catch (error) {
      setOutput(
        `Error: ${error instanceof Error ? error.message : "Generation failed"}`
      );
    }
  };

  const reset = () => {
    setOutput("");
    setCount(5);
    setSelectedTemplate(mockDataTemplates[0].id);
    setSearchQuery("");
    setSelectedCategory("All");
  };

  const actions: ToolAction[] = [
    {
      label: "Generate",
      onClick: handleGenerate,
      icon: Database,
      variant: "primary",
    },
    {
      label: "Regenerate",
      onClick: handleGenerate,
      icon: RefreshCw,
      variant: "secondary",
      disabled: !output,
    },
    {
      label: "Reset",
      onClick: reset,
      icon: RefreshCw,
      variant: "secondary",
    },
  ];

  return (
    <div className="flex flex-col h-full space-y-6">
      <ToolHeader
        title="Mock Data Generator"
        description="Generate realistic mock data for testing using 100+ predefined templates powered by schema generation"
      />

      {/* Template Info Card */}
      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-1">
              {currentTemplate.name}
            </h3>
            <p className="text-sm text-blue-800 dark:text-blue-200">
              {currentTemplate.description}
            </p>
          </div>
          <span className="text-xs px-2 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 rounded-md shrink-0">
            {currentTemplate.category}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Category Filter */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Category
          </label>
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setSearchQuery(""); // Clear search when changing category
            }}
            className="px-4 py-2 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              transition-all duration-200"
          >
            <option value="All">
              All Categories ({mockDataTemplates.length})
            </option>
            {categories.map((category) => {
              const count = getTemplatesByCategory(category).length;
              return (
                <option key={category} value={category}>
                  {category} ({count})
                </option>
              );
            })}
          </select>
        </div>

        {/* Search */}
        <div className="flex flex-col gap-2 md:col-span-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Search Templates
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, description, or category..."
              className="w-full pl-10 pr-4 py-2 font-mono text-sm
                bg-white/70 dark:bg-[#030712]/70
                backdrop-blur-xl
                border border-slate-200/60 dark:border-white/15
                rounded-xl
                text-gray-900 dark:text-gray-100
                placeholder:text-slate-400
                focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
                transition-all duration-200"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Data Type Selector */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100 flex items-center justify-between">
            <span>Data Type</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredTemplates.length} templates
            </span>
          </label>
          <select
            value={selectedTemplate}
            onChange={(e) => {
              setSelectedTemplate(e.target.value);
              setSearchQuery(""); // Clear search when changing category
            }}
            className="px-4 py-2 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              transition-all duration-200"
          >
            {filteredTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} — {template.category}
              </option>
            ))}
          </select>
          {/* <select
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
            className="px-4 py-2 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              transition-all duration-200
              max-h-60"
            size={8}
          >
            {filteredTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} — {template.category}
              </option>
            ))}
          </select> */}
          {filteredTemplates.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
              No templates found matching your criteria
            </p>
          )}
        </div>

        {/* Count Selector */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-gray-900 dark:text-gray-100">
            Number of Records
          </label>
          <input
            type="number"
            min="1"
            max="150"
            value={count}
            onChange={(e) =>
              setCount(Math.max(1, Math.min(150, parseInt(e.target.value) || 1)))
            }
            className="px-4 py-2 font-mono text-sm
              bg-white/70 dark:bg-[#030712]/70
              backdrop-blur-xl
              border border-slate-200/60 dark:border-white/15
              rounded-xl
              text-gray-900 dark:text-gray-100
              focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400
              transition-all duration-200"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate 1-150 records at a time
          </p>
        </div>
      </div>

      <ToolActions actions={actions} />

      <ToolOutput
        value={output}
        label="Generated Data (JSON)"
        placeholder="Click 'Generate' to create mock data..."
        rows={20}
      />

      {/* Stats & Info */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl">
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {mockDataTemplates.length}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Total Templates
          </div>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl">
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {categories.length}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Categories
          </div>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl">
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            240+
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Unique Fields
          </div>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl">
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Dynamic
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Schema-Based
          </div>
        </div>
      </div>

      {/* Usage Instructions */}
      <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
          Available Categories:
        </h4>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => {
            const count = getTemplatesByCategory(category).length;
            return (
              <button
                key={category}
                onClick={() => {
                  setSelectedCategory(category);
                  setSearchQuery("");
                }}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all ${
                  selectedCategory === category
                    ? "bg-indigo-600 text-white"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {category} ({count})
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
