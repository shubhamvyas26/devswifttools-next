import React from 'react';
import { ToolDefinition } from '@/data/tools.registry';
import { CodeExample } from './CodeExample';
import { CheckCircle2, AlertCircle, Lightbulb, Settings2 } from 'lucide-react';

interface ToolDocSectionProps {
  tool: ToolDefinition;
}

export const ToolDocSection: React.FC<ToolDocSectionProps> = ({ tool }) => {
  return (
    <section
      id={tool.id}
      className="scroll-mt-20 space-y-6 pb-12 border-b border-slate-200/60 dark:border-white/15 last:border-0"
    >
      {/* Tool Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100">
            {tool.name}
          </h2>
          {tool.badge && (
            <span className="px-2.5 py-1 text-xs font-bold bg-orange-100 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 rounded-full uppercase">
              {tool.badge}
            </span>
          )}
        </div>
        <p className="text-lg text-gray-600 dark:text-gray-400">
          {tool.longDescription || tool.description}
        </p>
        <a
          href={tool.route}
          className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
        >
          Open Tool →
        </a>
      </div>

      {/* Features */}
      {tool.features && tool.features.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={20} className="text-green-600 dark:text-green-400" />
            <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">Features</h3>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {tool.features.map((feature, index) => (
              <li
                key={index}
                className="flex items-start gap-2 text-gray-700 dark:text-gray-300"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                <span className="text-sm leading-relaxed">{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Use Cases */}
      {tool.useCases && tool.useCases.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Lightbulb size={20} className="text-amber-600 dark:text-amber-400" />
            <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">Use Cases</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tool.useCases.map((useCase, index) => (
              <div
                key={index}
                className="p-3 bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/60 dark:border-amber-900/30 rounded-lg"
              >
                <p className="text-sm text-gray-700 dark:text-gray-300">{useCase}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Options */}
      {tool.options && tool.options.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Settings2 size={20} className="text-blue-600 dark:text-blue-400" />
            <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">
              Configuration Options
            </h3>
          </div>
          <div className="space-y-2">
            {tool.options.map((option, index) => (
              <div
                key={index}
                className="p-4 bg-blue-50/50 dark:bg-blue-950/10 border border-blue-200/60 dark:border-blue-900/30 rounded-lg"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-slate-900 dark:text-gray-100">
                        {option.name}
                      </h4>
                      {option.type && (
                        <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded">
                          {option.type}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {option.description}
                    </p>
                  </div>
                  {option.defaultValue !== undefined && (
                    <div className="text-xs text-gray-500 dark:text-gray-500 font-mono shrink-0">
                      Default: {String(option.defaultValue)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Examples */}
      {tool.examples && tool.examples.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100">Examples</h3>
          <div className="space-y-6">
            {tool.examples.map((example, index) => (
              <CodeExample
                key={index}
                title={example.title}
                description={example.description}
                input={example.input}
                output={example.output}
              />
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      {tool.notes && tool.notes.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100">
              Important Notes
            </h3>
          </div>
          <ul className="space-y-2">
            {tool.notes.map((note, index) => (
              <li
                key={index}
                className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300 p-3 bg-indigo-50/50 dark:bg-indigo-950/10 border border-indigo-200/60 dark:border-indigo-900/30 rounded-lg"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Limitations */}
      {tool.limitations && tool.limitations.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100">Limitations</h3>
          <ul className="space-y-2">
            {tool.limitations.map((limitation, index) => (
              <li
                key={index}
                className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gray-400 shrink-0" />
                <span>{limitation}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
