'use client';

/**
 * Professional Resume Template
 * Clean, ATS-friendly resume template
 */

import type { Resume } from '@/types/resume';
import { Mail, Phone, MapPin, Globe, Linkedin, Github } from 'lucide-react';

interface ProfessionalTemplateProps {
  resume: Resume;
}

export function ProfessionalTemplate({ resume }: ProfessionalTemplateProps) {
  const { personal, summary, sections } = resume;

  return (
    <div className="bg-white text-gray-900 p-12 min-h-[297mm] w-full" id="resume-preview">
      {/* Header */}
      <div className="border-b-2 border-gray-300 pb-6 mb-6">
        <h1 className="text-4xl font-bold text-gray-900 mb-3">
          {personal.fullName}
        </h1>

        {/* Contact Information */}
        <div className="flex flex-wrap gap-4 text-sm text-gray-600">
          {personal.email && (
            <div className="flex items-center gap-1.5">
              <Mail className="w-4 h-4" />
              <span>{personal.email}</span>
            </div>
          )}
          {personal.phone && (
            <div className="flex items-center gap-1.5">
              <Phone className="w-4 h-4" />
              <span>{personal.phone}</span>
            </div>
          )}
          {personal.location && (
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4" />
              <span>{personal.location}</span>
            </div>
          )}
          {personal.website && (
            <div className="flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              <a href={personal.website} className="text-indigo-600 hover:underline" target="_blank" rel="noopener noreferrer">
                Website
              </a>
            </div>
          )}
          {personal.linkedin && (
            <div className="flex items-center gap-1.5">
              <Linkedin className="w-4 h-4" />
              <a href={personal.linkedin} className="text-indigo-600 hover:underline" target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>
            </div>
          )}
          {personal.github && (
            <div className="flex items-center gap-1.5">
              <Github className="w-4 h-4" />
              <a href={personal.github} className="text-indigo-600 hover:underline" target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Professional Summary */}
      {summary && (
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-3 uppercase tracking-wide">
            Professional Summary
          </h2>
          <p className="text-gray-700 leading-relaxed">{summary}</p>
        </div>
      )}

      {/* Sections */}
      {sections
        .filter((section) => section.visible)
        .sort((a, b) => a.order - b.order)
        .map((section) => (
          <div key={section.id} className="mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-3 uppercase tracking-wide border-b border-gray-300 pb-2">
              {section.title}
            </h2>

            {/* Experience Section */}
            {section.type === 'experience' && Array.isArray(section.data) && (
              <div className="space-y-4">
                {section.data.map((exp: any) => (
                  <div key={exp.id}>
                    <div className="flex justify-between items-start mb-1">
                      <div>
                        <h3 className="font-semibold text-gray-900">{exp.position}</h3>
                        <p className="text-gray-700">{exp.company}</p>
                      </div>
                      <div className="text-right text-sm text-gray-600">
                        <p>{exp.location}</p>
                        <p>
                          {exp.startDate} - {exp.current ? 'Present' : exp.endDate}
                        </p>
                      </div>
                    </div>
                    {exp.description && exp.description.length > 0 && (
                      <ul className="list-disc list-inside space-y-1 text-gray-700 ml-2">
                        {exp.description.map((desc: string, idx: number) => (
                          <li key={idx}>{desc}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Education Section */}
            {section.type === 'education' && Array.isArray(section.data) && (
              <div className="space-y-4">
                {section.data.map((edu: any) => (
                  <div key={edu.id}>
                    <div className="flex justify-between items-start mb-1">
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {edu.degree} in {edu.field}
                        </h3>
                        <p className="text-gray-700">{edu.institution}</p>
                        {edu.gpa && <p className="text-sm text-gray-600">GPA: {edu.gpa}</p>}
                      </div>
                      <div className="text-right text-sm text-gray-600">
                        <p>{edu.location}</p>
                        <p>
                          {edu.startDate} - {edu.endDate}
                        </p>
                      </div>
                    </div>
                    {edu.description && edu.description.length > 0 && (
                      <ul className="list-disc list-inside space-y-1 text-gray-700 ml-2">
                        {edu.description.map((desc: string, idx: number) => (
                          <li key={idx}>{desc}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Skills Section */}
            {section.type === 'skills' && Array.isArray(section.data) && (
              <div className="space-y-3">
                {section.data.map((skillCat: any) => (
                  <div key={skillCat.id}>
                    <p className="text-gray-700">
                      <span className="font-semibold">{skillCat.category}:</span>{' '}
                      {skillCat.skills.join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Projects Section */}
            {section.type === 'projects' && Array.isArray(section.data) && (
              <div className="space-y-4">
                {section.data.map((project: any) => (
                  <div key={project.id}>
                    <div className="mb-1">
                      <h3 className="font-semibold text-gray-900 inline">{project.name}</h3>
                      {project.url && (
                        <a
                          href={project.url}
                          className="text-indigo-600 hover:underline ml-2 text-sm"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          [Link]
                        </a>
                      )}
                    </div>
                    <p className="text-gray-700 mb-1">{project.description}</p>
                    {project.technologies && project.technologies.length > 0 && (
                      <p className="text-sm text-gray-600 mb-1">
                        <span className="font-medium">Technologies:</span> {project.technologies.join(', ')}
                      </p>
                    )}
                    {project.highlights && project.highlights.length > 0 && (
                      <ul className="list-disc list-inside space-y-1 text-gray-700 ml-2">
                        {project.highlights.map((highlight: string, idx: number) => (
                          <li key={idx}>{highlight}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Certifications Section */}
            {section.type === 'certifications' && Array.isArray(section.data) && (
              <div className="space-y-2">
                {section.data.map((cert: any) => (
                  <div key={cert.id} className="flex justify-between">
                    <div>
                      <span className="font-semibold text-gray-900">{cert.name}</span>
                      <span className="text-gray-700"> - {cert.issuer}</span>
                      {cert.url && (
                        <a
                          href={cert.url}
                          className="text-indigo-600 hover:underline ml-2 text-sm"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          [Verify]
                        </a>
                      )}
                    </div>
                    <span className="text-sm text-gray-600">{cert.date}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Languages Section */}
            {section.type === 'languages' && Array.isArray(section.data) && (
              <div className="grid grid-cols-2 gap-2">
                {section.data.map((lang: any) => (
                  <div key={lang.id} className="flex justify-between">
                    <span className="font-medium text-gray-900">{lang.language}</span>
                    <span className="text-gray-600">{lang.proficiency}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Custom Section */}
            {section.type === 'custom' && section.data && (
              <div className="text-gray-700 whitespace-pre-wrap">{section.data.content}</div>
            )}
          </div>
        ))}
    </div>
  );
}
