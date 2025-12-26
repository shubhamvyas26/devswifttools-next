import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Database,
  FileSpreadsheet,
  Code,
  Image as ImageIcon,
  Gauge,
  Globe,
  Laptop,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Footer } from "@/components/common/Footer";

export const metadata: Metadata = {
  title:
    "Free Online Converters - JSON, Base64, Markdown & Unit Converter | DevSwiftTools",
  description:
    "Free online converter tools for developers. Convert JSON to SQL/CSV, Base64 to Image, Markdown to HTML, and convert units. Privacy-first, client-side processing. No registration required.",
  keywords: [
    "online converter",
    "free converter tools",
    "json to sql converter",
    "json to csv converter",
    "base64 to image converter",
    "markdown to html converter",
    "unit converter",
    "developer tools",
    "conversion tools",
    "data converter",
    "format converter",
    "free online tools",
  ],
  openGraph: {
    title: "Free Online Converters for Developers",
    description:
      "Convert JSON, Base64, Markdown, and Units with our free online tools. Privacy-first, instant conversion.",
    type: "website",
    url: "https://devswifttools.com/converters",
  },
  alternates: {
    canonical: "https://devswifttools.com/converters",
  },
};

const converters = [
  {
    name: "JSON to SQL",
    description:
      "Convert JSON data to SQL INSERT statements for database imports",
    href: "/tools/json-to-sql",
    icon: Database,
    keywords: "JSON, SQL, database, INSERT",
  },
  {
    name: "JSON to CSV",
    description: "Transform JSON arrays into CSV format for spreadsheets",
    href: "/tools/json-to-csv",
    icon: FileSpreadsheet,
    keywords: "JSON, CSV, Excel, spreadsheet",
  },
  {
    name: "Markdown to HTML",
    description: "Convert Markdown syntax to clean HTML markup",
    href: "/tools/md-to-html",
    icon: Code,
    keywords: "Markdown, HTML, markup",
  },
  {
    name: "Base64 to Image",
    description: "Decode Base64 strings and preview images instantly",
    href: "/tools/base64-to-image",
    icon: ImageIcon,
    keywords: "Base64, image, decode",
  },
  {
    name: "Unit Converter",
    description: "Convert between length, weight, temperature, and time units",
    href: "/tools/unit-converter",
    icon: Gauge,
    keywords: "units, measurement, conversion",
  },
];

export default function ConvertersPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
      {/* Background Pattern - Subtle Grid */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <div className="relative z-10 max-w-300 mx-auto px-4 sm:px-6 lg:px-8 py-24 space-y-32">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-20 pt-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-semibold tracking-wide uppercase mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Developer Utilities</span>
          </div>

          <h1 className="text-5xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-gray-100 mb-6">
            Transform Your Data{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">
              Instantly
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Free online tools to convert{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              JSON
            </span>
            ,{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              Markdown
            </span>
            ,{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              Base64
            </span>{" "}
            and more. All processing happens in your browser - your data never
            leaves your device.
          </p>
        </div>

        {/* Tools Grid - Reduced overall card size */}
        <div
          id="tools-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-24"
        >
          {converters.map((converter) => {
            const Icon = converter.icon;
            return (
              <Link
                key={converter.href}
                href={converter.href}
                className="group relative flex flex-col p-5 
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

                {/* Reduced margin below icon: mb-6 -> mb-4 */}
                <div className="mb-4 inline-flex p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 w-fit group-hover:scale-105 transition-transform duration-300">
                  <Icon className="w-6 h-6" />
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100 mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {converter.name}
                </h3>

                {/* Reduced margin below description: mb-6 -> mb-4 */}
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 grow leading-relaxed">
                  {converter.description}
                </p>

                {/* Reduced top padding on footer: pt-4 -> pt-3 */}
                <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {converter.keywords.split(",")[0]}
                  </span>
                  <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                    Try it now
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Content Section */}
        <div className="max-w-4xl mx-auto space-y-20">
          {/* Intro Section */}
          <section className="relative">
            <div className="absolute -left-4 top-0 bottom-0 w-1 bg-linear-to-r from-indigo-500 to-transparent rounded-full hidden md:block"></div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-6">
              Why Use Online Converters?
            </h2>
            <div className="prose prose-lg dark:prose-invert max-w-none text-slate-600 dark:text-slate-400">
              <p>
                Online converters save time and eliminate the need for complex
                software installations. Whether you're a developer working with
                APIs, a data analyst processing spreadsheets, or a content
                creator managing files, our tools help you convert data formats
                instantly.
              </p>
            </div>
          </section>

          {/* Features Grid */}
          <section>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-10 text-center md:text-left">
              Features of Our Tools
            </h2>
            <div className="grid sm:grid-cols-2 gap-8">
              {[
                {
                  title: "Instant Results",
                  desc: "Lightning-fast conversions with no server delays.",
                  icon: Zap,
                },
                {
                  title: "Privacy-First",
                  desc: "All processing happens in your browser, data never uploaded.",
                  icon: ShieldCheck,
                },
                {
                  title: "No Installation",
                  desc: "Works directly in your web browser. No setup required.",
                  icon: Globe,
                },
                {
                  title: "Cross-Platform",
                  desc: "Works perfectly on Windows, Mac, Linux, and mobile devices.",
                  icon: Laptop,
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

          {/* Popular Use Cases List */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-gray-100 mb-8 border-b border-slate-200 dark:border-slate-800 pb-4">
              Popular Use Cases
            </h2>
            <div className="space-y-8">
              {[
                {
                  title: "JSON to SQL Converter",
                  desc: "Perfect for developers migrating data to databases. Convert JSON API responses into SQL INSERT statements for MySQL, PostgreSQL, SQLite, and other databases.",
                },
                {
                  title: "JSON to CSV Converter",
                  desc: "Ideal for data analysts who need to import JSON data into Excel, Google Sheets, or other spreadsheet applications. Automatically handles nested structures.",
                },
                {
                  title: "Base64 to Image Converter",
                  desc: "Essential for developers working with base64-encoded images in HTML, CSS, or APIs. Decode and preview images instantly without external tools.",
                },
                {
                  title: "Markdown to HTML Converter",
                  desc: "Convert Markdown documentation, README files, or blog posts to HTML markup. Great for content creators and technical writers.",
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

          {/* FAQ Section */}
          <section className="space-y-6">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-8">
              Frequently Asked Questions
            </h2>
            <div className="grid gap-6">
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Are these converters really free?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Yes! All our converter tools are 100% free with no
                  limitations. No registration, no credit card, no hidden costs.
                  Use them as much as you need.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Is my data safe when using these converters?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Absolutely. All conversions happen entirely in your browser
                  using JavaScript. Your data never leaves your device and is
                  not sent to any server.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  What file size limits are there?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Since processing happens in your browser, limits depend on
                  your device's memory. Most conversions work smoothly with
                  files up to several megabytes.
                </p>
              </div>
            </div>
          </section>

          {/* Bottom CTA - Now using <a> tag instead of <button> */}
          <section className="text-center py-16 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-4">
              Start Converting Now
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mb-8 max-w-xl mx-auto">
              Choose a converter tool above and transform your data in seconds.
            </p>
            {/* Replace <a> with <Link> in Next.js */}
            <a
              href="#tools-grid"
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
            >
              Go to Converters
            </a>
          </section>
        </div>
      </div>
      <Footer></Footer>
    </div>
  );
}
