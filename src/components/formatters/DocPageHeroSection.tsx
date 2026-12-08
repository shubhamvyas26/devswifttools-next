import Link from '@/components/common/Link';
import { VersionZap } from "../common/VersionZap";
import { ChevronRight } from "lucide-react";

export interface FormatterDocTitleSectionProps {
  language: string;
  routeTo: string;
  codeSnippet: JSX.Element;  
}

export function DocPageTitleSection({
  language,
  routeTo,
  codeSnippet,
}: FormatterDocTitleSectionProps) {
  return (
    <section className="relative pt-24 pb-20 overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-[radial-gradient(circle_at_center,_var(--tw-gradient-from)_0%,_transparent_70%)] from-indigo-100/40 dark:from-indigo-900/10 -z-10" />
        
        <div className="container mx-auto px-6 max-w-6xl text-center">
          {/* <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-sm font-semibold mb-8 border border-indigo-100 dark:border-indigo-800">
            <Zap size={14} className="fill-current" />
            <span>v2.0 Performance Update</span>
          </div> */}
          <VersionZap></VersionZap>
          <h1 className="text-5xl md:text-7xl font-black text-slate-900 dark:text-gray-100 mb-8 tracking-tight">
            The Professional <br />
            <span className="bg-linear-to-r from-indigo-600 to-violet-500 bg-clip-text text-transparent">
              {language} Formatter Online
            </span>
          </h1>
          
          <p className="text-xl text-slate-600 dark:text-slate-400 mb-12 max-w-3xl mx-auto leading-relaxed">
            Beautifully format, rigorously validate, and instantly compress your {language} documents.
            Designed for developers who demand speed, privacy, and precision.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href={routeTo} className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 text-lg font-bold bg-indigo-600 text-white rounded-2xl hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-500/30 transition-all active:scale-95">
              Format Your {language}
              <ChevronRight className="w-5 h-5" />
            </Link>
          </div>
          
          {/* Hero Mockup/Preview */}
          <div className="mt-20 relative mx-auto max-w-5xl">
            <div className="absolute inset-0 bg-indigo-500/20 blur-3xl -z-10 rounded-full" />
            <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 overflow-hidden text-left p-1">
               <div className="flex gap-1.5 p-4 border-b border-slate-800">
                  <div className="w-3 h-3 rounded-full bg-red-500/50" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
               </div>
                {codeSnippet}
            </div>
          </div>
        </div>
      </section>
  );
}