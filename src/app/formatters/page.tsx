import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Braces,
  FileCode,
  FileText,
  Database as DatabaseIcon,
  Code2,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Footer } from "@/components/common/Footer";

export const metadata: Metadata = {
  title:
    "Free Online Formatters - JSON, XML, YAML, SQL, HTML Beautifier | DevSwiftTools",
  description:
    "Free online formatter and beautifier tools. Format, prettify, validate JSON, XML, YAML, SQL, HTML, JSON5. Privacy-first, instant formatting. Best online code formatter.",
  keywords: [
    "json formatter",
    "xml formatter",
    "yaml formatter",
    "sql formatter",
    "html formatter",
    "json5 formatter",
    "code beautifier",
    "json beautifier",
    "xml beautifier",
    "online formatter",
    "code formatter",
    "prettify json",
    "format xml",
    "validate json",
    "minify json",
    "free formatter",
  ],
  openGraph: {
    title: "Free Online Code Formatters & Beautifiers",
    description:
      "Format and beautify JSON, XML, YAML, SQL, HTML with our free tools. Instant formatting, validation, and minification.",
    type: "website",
    url: "https://devswifttools.com/formatters",
  },
  alternates: {
    canonical: "https://devswifttools.com/formatters",
  },
};

const formatters = [
  {
    name: "JSON Formatter",
    description:
      "Beautify, minify, validate and sort JSON data with syntax highlighting",
    href: "/tools/json-formatter",
    icon: Braces,
    keywords: "JSON, beautify, validate, minify",
  },
  {
    name: "XML Formatter",
    description: "Format and validate XML documents with proper indentation",
    href: "/tools/xml-formatter",
    icon: FileCode,
    keywords: "XML, beautify, validate",
  },
  {
    name: "YAML Formatter",
    description: "Format and validate YAML files with clean structure",
    href: "/tools/yaml-formatter",
    icon: FileText,
    keywords: "YAML, format, validate",
  },
  {
    name: "SQL Formatter",
    description: "Beautify SQL queries with support for multiple dialects",
    href: "/tools/sql-formatter",
    icon: DatabaseIcon,
    keywords: "SQL, MySQL, PostgreSQL, format",
  },
  {
    name: "HTML Formatter",
    description: "Format and minify HTML code with proper indentation",
    href: "/tools/html-formatter",
    icon: Code2,
    keywords: "HTML, beautify, minify",
  },
  {
    name: "JSON5 Formatter",
    description: "Format JSON5 with comments and convert to standard JSON",
    href: "/tools/json5-formatter",
    icon: Braces,
    keywords: "JSON5, comments, convert",
  },
];

export default function FormattersPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
      {/* Background Pattern - Subtle Grid */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <div className="relative z-10 max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-24 space-y-32">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-20 pt-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-semibold tracking-wide uppercase mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Developer Tools</span>
          </div>

          <h1 className="text-5xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-gray-100 mb-6">
            Make Your Code{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">
              Beautiful
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Instant, privacy-focused formatters for{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              JSON
            </span>
            ,{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              SQL
            </span>
            ,{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              XML
            </span>{" "}
            and more. No servers. No tracking. Just clean code.
          </p>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-24">
          {formatters.map((formatter) => {
            const Icon = formatter.icon;
            return (
              <a
                key={formatter.href}
                href={formatter.href}
                className="group relative flex flex-col p-6 
                  bg-white dark:bg-slate-900 
                  rounded-2xl 
                  border border-slate-200 dark:border-slate-800 
                  shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 dark:hover:shadow-indigo-900/10
                  hover:border-indigo-500/50 dark:hover:border-indigo-500/50
                  transition-all duration-300 ease-out
                  overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <ArrowRight className="w-5 h-5 text-indigo-500 -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                </div>

                <div className="mb-6 inline-flex p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 w-fit group-hover:scale-110 transition-transform duration-300">
                  <Icon className="w-6 h-6" />
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {formatter.name}
                </h3>

                <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 flex-grow leading-relaxed">
                  {formatter.description}
                </p>

                <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {formatter.keywords.split(",")[0]}
                  </span>
                  <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                    Format Now
                  </span>
                </div>
              </a>
            );
          })}
        </div>

        {/* Content Section - Styled as "Documentation/Blog" style */}
        <div className="max-w-4xl mx-auto space-y-20">
          {/* Intro Section */}
          <section className="relative">
            <div className="absolute -left-4 top-0 bottom-0 w-1 bg-linear-to-r from-indigo-500 to-transparent rounded-full hidden md:block"></div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-6">
              What is a Code Formatter?
            </h2>
            <div className="prose prose-lg dark:prose-invert max-w-none text-slate-600 dark:text-slate-400">
              <p>
                A code formatter (also called a beautifier or prettifier) is a
                developer tool that automatically reorganizes your code
                structure to adhere to consistent standards. It handles
                indentation, spacing, and line breaks, transforming minified or
                messy code into a readable, maintainable format.
              </p>
            </div>
          </section>

          {/* Benefits Grid */}
          <section>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-10 text-center md:text-left">
              Why use our tools?
            </h2>
            <div className="grid sm:grid-cols-2 gap-8">
              {[
                {
                  title: "Instant Results",
                  desc: "Format code in milliseconds directly in your browser.",
                  icon: Zap,
                },
                {
                  title: "Privacy First",
                  desc: "Zero data transfer. Your code never leaves your device.",
                  icon: ShieldCheck,
                },
                {
                  title: "Zero Setup",
                  desc: "No IDE plugins, npm installs, or configuration files needed.",
                  icon: CheckCircle2,
                },
                {
                  title: "Validation",
                  desc: "Instant syntax checking with helpful error messages.",
                  icon: Code2,
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex gap-4 p-4 rounded-xl hover:bg-white/50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="shrink-0">
                    <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg text-indigo-600 dark:text-indigo-400">
                      <item.icon className="w-5 h-5" />
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-gray-100 mb-1">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Detailed Tool List */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-gray-100 mb-8 border-b border-slate-200 dark:border-slate-800 pb-4">
              Supported Languages
            </h2>
            <div className="space-y-8">
              {[
                {
                  title: "JSON Formatter",
                  desc: "The gold standard for API debugging. Validate, beautify, and explore complex JSON structures.",
                },
                {
                  title: "SQL Beautifier",
                  desc: "Optimize your queries. Supports multiple dialects including PostgreSQL, MySQL, and standard SQL.",
                },
                {
                  title: "XML & HTML",
                  desc: "Clean up markup languages. Perfect for SOAP responses, RSS feeds, or legacy web templates.",
                },
                {
                  title: "YAML Validator",
                  desc: "Essential for DevOps. Ensure your Docker compose and Kubernetes configs are structurally perfect.",
                },
              ].map((tool, i) => (
                <div key={i} className="group">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                    {tool.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Use Cases - Pill Layout */}
          <section>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-6">
              Common Use Cases
            </h2>
            <div className="flex flex-wrap gap-3">
              {[
                "API Development",
                "Database Administration",
                "DevOps Configuration",
                "Code Reviews",
                "Legacy Code Refactoring",
                "Data Analysis",
                "Documentation",
              ].map((tag) => (
                <span
                  key={tag}
                  className="px-4 py-2 rounded-full text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                >
                  {tag}
                </span>
              ))}
            </div>
          </section>

          {/* FAQ Accordion Style */}
          <section className="space-y-6">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-8">
              Frequently Asked Questions
            </h2>
            <div className="grid gap-6">
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Is this tool free?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Yes, completely free. No hidden fees, no daily limits, and no
                  login required.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Is it secure?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Absolutely. We use client-side processing, meaning your code
                  is processed directly in your browser's memory and is never
                  sent to our servers.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Can I format large files?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Yes. Since we don't upload files, the only limit is your
                  browser's memory. Files up to 5-10MB usually process
                  instantly.
                </p>
              </div>
            </div>
          </section>

          {/* Bottom CTA */}
          <section className="text-center py-16 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-4">
              Ready to clean up your code?
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mb-8 max-w-xl mx-auto">
              Select a tool from the grid above to get started instantly.
            </p>
            <Link
              href="/tools/json-formatter"
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
            >
              Get Started
            </Link>
          </section>
        </div>
      </div>
      <Footer></Footer>
    </div>
  );
}
