import Link from "next/link";
import { Home, Search, ArrowLeft, FileQuestion } from "lucide-react";

export const metadata = {
  title: "404 - Page Not Found | DevSwiftTools",
  description: "The page you are looking for does not exist.",
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#030712] flex items-center justify-center px-6">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[32px_32px] mask-[radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="relative z-10 max-w-3xl mx-auto text-center">
        {/* Icon */}
        <div className="mb-8 flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 bg-indigo-500/20 blur-3xl rounded-full" />
            <div className="relative p-6 bg-white dark:bg-slate-900/40 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-lg">
              <FileQuestion
                size={48}
                className="text-indigo-600 dark:text-indigo-400"
              />
            </div>
          </div>
        </div>

        {/* Error Code */}
        <div className="mb-4">
          <h1 className="text-6xl font-black text-slate-900 dark:text-white mb-2">
            404
          </h1>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-sm font-semibold">
            <Search size={16} />
            Page Not Found
          </div>
        </div>

        {/* Message */}
        <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">
          Oops! This page doesn't exist
        </h2>
        <p className="text-lg text-slate-600 dark:text-slate-400 mb-12 mx-auto">
          The page you're looking for might have been moved, deleted, or never
          existed in the first place.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 p-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-lg shadow-indigo-600/20 transition-all group"
          >
            <Home size={20} />
            Go Home
            <ArrowLeft
              size={16}
              className="group-hover:-translate-x-1 transition-transform rotate-180"
            />
          </Link>

          <Link
            href="/docs"
            className="inline-flex items-center gap-2 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-900 dark:text-white font-semibold rounded-lg transition-all"
          >
            <Search size={20} />
            Browse Tools
          </Link>
        </div>

        {/* Popular Tools */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-6">
            Popular Tools
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { name: "JSON Formatter", href: "/tools/json-formatter" },
              { name: "XML Formatter", href: "/tools/xml-formatter" },
              { name: "Diff Checker", href: "/tools/diffchecker" },
              { name: "UUID Generator", href: "/tools/uuid-generator" },
            ].map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="px-4 py-3 bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-500/50 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all"
              >
                {tool.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
