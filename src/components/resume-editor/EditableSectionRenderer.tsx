'use client';

/**
 * Editable Section Renderer
 * Renders sections with inline editing support
 */

import type { ResumeSection, DesignSettings } from '@/types/resume-editor';
import { InlineInput } from './InlineInput';
import { DeleteButton } from './ArrayEntryControls';
import { Plus } from 'lucide-react';
import { useResumeEditorStore } from '@/lib/store/resumeEditorStore';
import { generateId } from '@/lib/resume-editor/sectionConfig';

interface EditableSectionRendererProps {
  section: ResumeSection;
  design: DesignSettings;
}

export function EditableSectionRenderer({ section, design }: EditableSectionRendererProps) {
  const { updateSectionData } = useResumeEditorStore();
  const { type, title, config, data } = section;

  // Helper to update section data
  const updateData = (newData: any) => {
    updateSectionData(section.id, newData);
  };

  // Section title
  const renderTitle = () => {
    if (!config.showTitle) return null;

    return (
      <h2
        className="font-bold mb-4 uppercase tracking-wide"
        style={{
          fontSize: `${design.fontSize.heading}px`,
          color: design.accentColor,
        }}
      >
        {title}
      </h2>
    );
  };

  // Profile section
  if (type === 'profile') {
    return (
      <div className="mb-8">
        <InlineInput
          value={data.name}
          onChange={(value) => updateData({ ...data, name: value })}
          placeholder="Your Name"
          className="font-bold text-2xl"
        />
        <div className="flex flex-wrap gap-4 text-sm text-slate-600 mt-2">
          <InlineInput
            value={data.email}
            onChange={(value) => updateData({ ...data, email: value })}
            placeholder="email@example.com"
            className="text-sm"
          />
          <InlineInput
            value={data.phone}
            onChange={(value) => updateData({ ...data, phone: value })}
            placeholder="+1 234 567 8900"
            className="text-sm"
          />
          <InlineInput
            value={data.location}
            onChange={(value) => updateData({ ...data, location: value })}
            placeholder="City, Country"
            className="text-sm"
          />
        </div>
      </div>
    );
  }

  // Summary section
  if (type === 'summary') {
    return (
      <div>
        {renderTitle()}
        <InlineInput
          value={data.description}
          onChange={(value) => updateData({ description: value })}
          placeholder="Write a brief summary about yourself..."
          multiline
          rows={4}
          className="text-slate-700 leading-relaxed"
        />
      </div>
    );
  }

  // Experience section
  if (type === 'experience' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-4">
          {data.map((exp: any, index: number) => (
            <div key={exp.id} className="group relative">
              <DeleteButton
                onDelete={() => {
                  const newData = data.filter((_: any, i: number) => i !== index);
                  updateData(newData);
                }}
              />
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <InlineInput
                    value={exp.title}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...exp, title: value };
                      updateData(newData);
                    }}
                    placeholder="Job Title"
                    className="font-semibold"
                  />
                  <InlineInput
                    value={exp.subtitle}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...exp, subtitle: value };
                      updateData(newData);
                    }}
                    placeholder="Company Name"
                    className="text-slate-600"
                  />
                </div>
                <div className="text-right text-sm text-slate-500">
                  <InlineInput
                    value={exp.date}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...exp, date: value };
                      updateData(newData);
                    }}
                    placeholder="2020 - Present"
                    className="text-sm text-right"
                  />
                  <InlineInput
                    value={exp.location}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...exp, location: value };
                      updateData(newData);
                    }}
                    placeholder="City, Country"
                    className="text-sm text-right"
                  />
                </div>
              </div>
              {/* Bullet points */}
              <ul className="list-disc list-inside space-y-1 text-sm text-slate-700">
                {exp.pointers?.map((pointer: string, pIndex: number) => (
                  <li key={pIndex} className="flex items-start gap-2 group/pointer">
                    <span className="mt-1.5">•</span>
                    <InlineInput
                      value={pointer}
                      onChange={(value) => {
                        const newData = [...data];
                        const newPointers = [...exp.pointers];
                        newPointers[pIndex] = value;
                        newData[index] = { ...exp, pointers: newPointers };
                        updateData(newData);
                      }}
                      placeholder="Describe your achievement..."
                      className="flex-1 text-sm"
                    />
                    <button
                      onClick={() => {
                        const newData = [...data];
                        const newPointers = exp.pointers.filter((_: string, i: number) => i !== pIndex);
                        newData[index] = { ...exp, pointers: newPointers };
                        updateData(newData);
                      }}
                      className="text-red-600 opacity-0 group-hover/pointer:opacity-100 text-xs px-1"
                    >
                      ×
                    </button>
                  </li>
                ))}
                <button
                  onClick={() => {
                    const newData = [...data];
                    newData[index] = {
                      ...exp,
                      pointers: [...(exp.pointers || []), ''],
                    };
                    updateData(newData);
                  }}
                  className="text-xs text-indigo-600 hover:text-indigo-700 flex items-center gap-1 ml-6"
                >
                  <Plus size={12} /> Add bullet point
                </button>
              </ul>
            </div>
          ))}
        </div>
        <button
          onClick={() => {
            updateData([
              ...data,
              {
                id: generateId(),
                title: '',
                subtitle: '',
                date: '',
                location: '',
                pointers: [''],
              },
            ]);
          }}
          className="mt-4 flex items-center gap-2 px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          <Plus size={16} /> Add Experience
        </button>
      </div>
    );
  }

  // Skills section
  if (type === 'skills' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="flex flex-wrap gap-2">
          {data.map((skill: any, index: number) => (
            <div
              key={skill.id}
              className="group relative px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-sm flex items-center gap-2"
            >
              <InlineInput
                value={skill.name}
                onChange={(value) => {
                  const newData = [...data];
                  newData[index] = { ...skill, name: value };
                  updateData(newData);
                }}
                placeholder="Skill name"
                className="text-sm bg-transparent min-w-[60px]"
              />
              <button
                onClick={() => {
                  const newData = data.filter((_: any, i: number) => i !== index);
                  updateData(newData);
                }}
                className="text-red-600 opacity-0 group-hover:opacity-100 text-xs"
              >
                ×
              </button>
            </div>
          ))}
          <button
            onClick={() => {
              updateData([...data, { id: generateId(), name: '' }]);
            }}
            className="px-3 py-1 bg-indigo-600 text-white rounded-full text-sm flex items-center gap-1 hover:bg-indigo-700"
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
    );
  }

  // Education section
  if (type === 'education' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-4">
          {data.map((edu: any, index: number) => (
            <div key={edu.id} className="group relative">
              <DeleteButton
                onDelete={() => {
                  const newData = data.filter((_: any, i: number) => i !== index);
                  updateData(newData);
                }}
              />
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <InlineInput
                    value={edu.course}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...edu, course: value };
                      updateData(newData);
                    }}
                    placeholder="Degree / Course"
                    className="font-semibold"
                  />
                  <InlineInput
                    value={edu.university}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...edu, university: value };
                      updateData(newData);
                    }}
                    placeholder="University Name"
                    className="text-slate-600"
                  />
                </div>
                <div className="text-right text-sm text-slate-500">
                  <InlineInput
                    value={edu.date}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...edu, date: value };
                      updateData(newData);
                    }}
                    placeholder="2018 - 2022"
                    className="text-sm text-right"
                  />
                  <InlineInput
                    value={edu.location}
                    onChange={(value) => {
                      const newData = [...data];
                      newData[index] = { ...edu, location: value };
                      updateData(newData);
                    }}
                    placeholder="City, Country"
                    className="text-sm text-right"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() => {
            updateData([
              ...data,
              {
                id: generateId(),
                course: '',
                university: '',
                date: '',
                location: '',
              },
            ]);
          }}
          className="mt-4 flex items-center gap-2 px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          <Plus size={16} /> Add Education
        </button>
      </div>
    );
  }

  // Languages section
  if (type === 'languages' && Array.isArray(data)) {
    const proficiencyLevels: Record<string, number> = {
      'Native': 100,
      'Fluent': 90,
      'Professional': 75,
      'Intermediate': 50,
      'Basic': 25,
    };

    return (
      <div>
        {renderTitle()}
        <div className="space-y-3">
          {data.map((lang: any, index: number) => (
            <div key={lang.id} className="group relative">
              <DeleteButton
                onDelete={() => {
                  const newData = data.filter((_: any, i: number) => i !== index);
                  updateData(newData);
                }}
              />
              <div className="flex justify-between items-center mb-1">
                <InlineInput
                  value={lang.language}
                  onChange={(value) => {
                    const newData = [...data];
                    newData[index] = { ...lang, language: value };
                    updateData(newData);
                  }}
                  placeholder="Language"
                  className="font-medium text-slate-700"
                />
                <select
                  value={lang.proficiency}
                  onChange={(e) => {
                    const newData = [...data];
                    newData[index] = { ...lang, proficiency: e.target.value };
                    updateData(newData);
                  }}
                  className="text-sm text-slate-500 bg-transparent border-0 outline-none"
                >
                  <option value="Native">Native</option>
                  <option value="Fluent">Fluent</option>
                  <option value="Professional">Professional</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Basic">Basic</option>
                </select>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${lang.proficiencyScore || proficiencyLevels[lang.proficiency] || 50}%`,
                    backgroundColor: design.accentColor,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() => {
            updateData([
              ...data,
              { id: generateId(), language: '', proficiency: 'Professional' },
            ]);
          }}
          className="mt-4 flex items-center gap-2 px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          <Plus size={16} /> Add Language
        </button>
      </div>
    );
  }

  // For all other array-based sections, use a generic renderer
  if (Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-3">
          {data.map((item: any, index: number) => (
            <div key={item.id} className="group relative p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
              <DeleteButton
                onDelete={() => {
                  const newData = data.filter((_: any, i: number) => i !== index);
                  updateData(newData);
                }}
              />
              {/* Render all string fields */}
              {Object.entries(item).map(([key, value]) => {
                if (key === 'id' || typeof value !== 'string') return null;
                return (
                  <InlineInput
                    key={key}
                    value={value as string}
                    onChange={(newValue) => {
                      const newData = [...data];
                      newData[index] = { ...item, [key]: newValue };
                      updateData(newData);
                    }}
                    placeholder={key.charAt(0).toUpperCase() + key.slice(1)}
                    className={key === 'title' ? 'font-semibold' : 'text-sm text-slate-600'}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <button
          onClick={() => {
            // Create a template based on the first item
            const template = data[0] || { id: generateId(), title: '', description: '' };
            const newItem: any = { id: generateId() };
            Object.keys(template).forEach((key) => {
              if (key !== 'id') {
                newItem[key] = '';
              }
            });
            updateData([...data, newItem]);
          }}
          className="mt-4 flex items-center gap-2 px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          <Plus size={16} /> Add Entry
        </button>
      </div>
    );
  }

  // Fallback for unknown section types
  return (
    <div>
      {renderTitle()}
      <p className="text-slate-500 text-sm italic">
        {type} section (no editor defined)
      </p>
    </div>
  );
}
