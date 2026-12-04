"use client";

/**
 * Mock Data Generator
 * Generate realistic mock data for testing using 100+ predefined templates
 * Powered by schema generation engine
 */

import { useState, useMemo } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { ToolOutput } from "@/components/tools/ToolOutput";
import { Workbench } from "@/components/tools/Workbench";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { Database, RefreshCw } from "lucide-react";
import {
  mockDataTemplates,
  categories,
  getTemplatesByCategory,
  searchTemplates,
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
    <>
      <ToolHeader
        title="Mock Data Generator"
        description="Generate realistic mock data for testing from predefined templates"
      />

      <Workbench
        bar={<ToolActions actions={actions} />}
        status={output ? `${count} record${count > 1 ? "s" : ""} · ${currentTemplate.name}` : `${mockDataTemplates.length} templates · ${categories.length} categories`}
      >
        <div className="pane">
          <div className="pane-head"><b>Template</b><span className="meta">{filteredTemplates.length} shown</span></div>
          <div className="pane-body"><div className="wb-body" style={{ display: "grid", gap: 20 }}>
            <div>
              <h3 style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-.015em" }}>{currentTemplate.name}</h3>
              <p style={{ marginTop: 4, fontSize: 14, color: "var(--mute)" }}>{currentTemplate.description}</p>
            </div>
            <label className="field">
              <span>Search templates</span>
              <input className="ctl" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="user, order, invoice…" />
            </label>
            <div className="field">
              <span>Category</span>
              <div className="wb-group">
                {["All", ...categories].map((category) => (
                  <button
                    key={category}
                    type="button"
                    className="chip"
                    aria-pressed={selectedCategory === category}
                    onClick={() => { setSelectedCategory(category); setSearchQuery(""); }}
                  >
                    {category} <small style={{ fontFamily: "var(--mono)", fontWeight: 500, color: "var(--dim)" }}>{category === "All" ? mockDataTemplates.length : getTemplatesByCategory(category).length}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="fields">
              <label className="field">
                <span>Data type</span>
                <select className="ctl" value={selectedTemplate} onChange={(e) => { setSelectedTemplate(e.target.value); setSearchQuery(""); }} disabled={!filteredTemplates.length}>
                  {filteredTemplates.map((template) => (
                    <option key={template.id} value={template.id}>{template.name}</option>
                  ))}
                </select>
                {!filteredTemplates.length && <small className="help">No template matches that search.</small>}
              </label>
              <label className="field">
                <span>Records <small>1–150</small></span>
                <input className="ctl" type="number" min="1" max="150" value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(150, parseInt(e.target.value) || 1)))} />
              </label>
            </div>
          </div></div>
        </div>
        <ToolOutput value={output} label="JSON" placeholder="Pick a template, then Generate." />
      </Workbench>
    </>
  );
}
