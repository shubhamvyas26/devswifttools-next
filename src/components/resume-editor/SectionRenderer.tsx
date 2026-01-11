'use client';

/**
 * Section Renderer
 * Dynamically renders sections based on type
 */

import type { ResumeSection, DesignSettings } from '@/types/resume-editor';

interface SectionRendererProps {
  section: ResumeSection;
  design: DesignSettings;
}

export function SectionRenderer({ section, design }: SectionRendererProps) {
  const { type, title, config, data } = section;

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
        <h1
          className="font-bold mb-2"
          style={{ fontSize: `${design.fontSize.name}px` }}
        >
          {data.name}
        </h1>
        <div className="flex flex-wrap gap-4 text-sm text-slate-600">
          {data.email && <span>{data.email}</span>}
          {data.phone && <span>{data.phone}</span>}
          {data.location && <span>{data.location}</span>}
        </div>
      </div>
    );
  }

  // Summary section
  if (type === 'summary') {
    return (
      <div>
        {renderTitle()}
        <p className="text-slate-700 leading-relaxed">{data.description}</p>
      </div>
    );
  }

  // Experience section
  if (type === 'experience' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-4">
          {data.map((exp: any) => (
            <div key={exp.id}>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-semibold">{exp.title}</h3>
                  <p className="text-slate-600">{exp.subtitle}</p>
                </div>
                <div className="text-right text-sm text-slate-500">
                  <p>{exp.date}</p>
                  <p>{exp.location}</p>
                </div>
              </div>
              {exp.pointers && exp.pointers.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-sm text-slate-700">
                  {exp.pointers.map((pointer: string, idx: number) => (
                    <li key={idx}>{pointer}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Skills section
  if (type === 'skills' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="flex flex-wrap gap-2">
          {data.map((skill: any) => (
            <span
              key={skill.id}
              className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-sm"
            >
              {skill.name}
            </span>
          ))}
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
          {data.map((edu: any) => (
            <div key={edu.id}>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold">{edu.course}</h3>
                  <p className="text-slate-600">{edu.university}</p>
                </div>
                <div className="text-right text-sm text-slate-500">
                  <p>{edu.date}</p>
                  <p>{edu.location}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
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
          {data.map((lang: any) => (
            <div key={lang.id}>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-slate-700">{lang.language}</span>
                <span className="text-sm text-slate-500">{lang.proficiency}</span>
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
      </div>
    );
  }

  // Achievements section
  if (type === 'achievements' && Array.isArray(data)) {
    const columns = config.columns || 2;
    return (
      <div>
        {renderTitle()}
        <div className={`grid grid-cols-1 md:grid-cols-${columns} gap-4`}>
          {data.map((achievement: any) => (
            <div key={achievement.id} className="flex items-start gap-3">
              {achievement.icon && config.showIcons && (
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: design.accentColor }}
                >
                  <span className="text-lg">{achievement.icon}</span>
                </div>
              )}
              <div>
                <h3 className="font-semibold text-slate-900">{achievement.title}</h3>
                <p className="text-sm text-slate-600">{achievement.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Custom section
  if (type === 'custom' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-4">
          {data.map((item: any) => (
            <div key={item.id} className="flex items-start gap-3">
              {item.icon && config.showIcons && (
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: design.accentColor }}
                >
                  <span>{item.icon}</span>
                </div>
              )}
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <h3 className="font-semibold text-slate-900">{item.title}</h3>
                  {item.date && config.showDate && (
                    <span className="text-sm text-slate-500">{item.date}</span>
                  )}
                </div>
                <p className="text-sm text-slate-600 mt-1">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Training/Courses section
  if (type === 'training' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-3">
          {data.map((training: any) => (
            <div key={training.id}>
              <div className="flex justify-between items-start">
                <h3 className="font-semibold text-slate-900">{training.title}</h3>
                {training.date && config.showDate && (
                  <span className="text-sm text-slate-500">{training.date}</span>
                )}
              </div>
              <p className="text-sm text-slate-600">{training.description}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Strengths section
  if (type === 'strengths' && Array.isArray(data)) {
    const columns = config.columns || 2;
    return (
      <div>
        {renderTitle()}
        <div className={`grid grid-cols-1 md:grid-cols-${columns} gap-4`}>
          {data.map((strength: any) => (
            <div key={strength.id} className="flex items-start gap-3">
              {strength.icon && config.showIcons && (
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: design.accentColor }}
                >
                  <span className="text-lg">{strength.icon}</span>
                </div>
              )}
              <div>
                <h3 className="font-semibold text-slate-900">{strength.title}</h3>
                <p className="text-sm text-slate-600">{strength.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Volunteering section
  if (type === 'volunteering' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-4">
          {data.map((vol: any) => (
            <div key={vol.id}>
              <div className="flex justify-between items-start mb-1">
                <div>
                  <h3 className="font-semibold text-slate-900">{vol.title}</h3>
                  <p className="text-slate-600">{vol.subtitle}</p>
                </div>
                {config.showDate && (
                  <span className="text-sm text-slate-500">{vol.date}</span>
                )}
              </div>
              <p className="text-sm text-slate-600">{vol.description}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Expertise section
  if (type === 'expertise' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-3">
          {data.map((exp: any) => (
            <div key={exp.id}>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-slate-700">{exp.title}</span>
                <span className="text-sm text-slate-500">{exp.progress}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${exp.progress}%`,
                    backgroundColor: design.accentColor,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Interests section
  if (type === 'interests' && Array.isArray(data)) {
    const columns = config.columns || 3;
    return (
      <div>
        {renderTitle()}
        <div className={`grid grid-cols-1 md:grid-cols-${columns} gap-3`}>
          {data.map((interest: any) => (
            <div key={interest.id} className="flex items-center gap-2">
              {interest.icon && config.showIcons && (
                <span className="text-lg">{interest.icon}</span>
              )}
              <div>
                <h3 className="font-medium text-slate-900">{interest.title}</h3>
                {interest.description && (
                  <p className="text-xs text-slate-600">{interest.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Certifications section
  if (type === 'certifications' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-3">
          {data.map((cert: any) => (
            <div key={cert.id}>
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-slate-900">{cert.title}</h3>
                  {cert.issuer && (
                    <p className="text-sm text-slate-600">{cert.issuer}</p>
                  )}
                </div>
                {cert.date && config.showDate && (
                  <span className="text-sm text-slate-500">{cert.date}</span>
                )}
              </div>
              {cert.description && (
                <p className="text-sm text-slate-600 mt-1">{cert.description}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Awards section
  if (type === 'awards' && Array.isArray(data)) {
    return (
      <div>
        {renderTitle()}
        <div className="space-y-3">
          {data.map((award: any) => (
            <div key={award.id} className="flex items-start gap-3">
              {award.icon && config.showIcons && (
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: design.accentColor }}
                >
                  <span className="text-lg">{award.icon}</span>
                </div>
              )}
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <h3 className="font-semibold text-slate-900">{award.title}</h3>
                  {award.date && config.showDate && (
                    <span className="text-sm text-slate-500">{award.date}</span>
                  )}
                </div>
                <p className="text-sm text-slate-600 mt-1">{award.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default fallback for unknown sections
  return (
    <div>
      {renderTitle()}
      <p className="text-slate-500 text-sm italic">
        {type} section (no renderer defined)
      </p>
    </div>
  );
}
