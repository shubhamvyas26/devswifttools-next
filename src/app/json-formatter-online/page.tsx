import React from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Code2,
  Maximize2,
  Cpu,
  Globe,
} from "lucide-react";
import { FooterSection } from "@/components/formatters/FooterSection";
import { QNA, FAQSection } from "@/components/formatters/FNQ";
import {
  FeatureItem,
  TrustNFeatureSection,
} from "@/components/formatters/TrustNFeatureSection";
import { DocPageTitleSection } from "@/components/formatters/DocPageHeroSection";

/**
 * Enhanced SEO Landing Page: JSON Formatter Online
 * Focuses on professional aesthetics, readability, and conversion.
 */

const FeatureCardItems: FeatureItem[] = [
  {
    icon: ShieldCheck,
    title: "End-to-End Privacy",
    desc: "We never see your data. Processing occurs in-browser using WebWorkers to ensure local isolation.",
  },
  {
    icon: Cpu,
    title: "Blazing Fast",
    desc: "Optimized algorithms handle deep-nested objects and large arrays without lag or browser freezing.",
  },
  {
    icon: Code2,
    title: "Clean Output",
    desc: "Industry-standard indentation and color-coding makes identifying nested structures effortless.",
  },
  {
    icon: Maximize2,
    title: "Smart Minification",
    desc: "Strip unnecessary whitespace for production-ready payloads while maintaining valid syntax.",
  },
  {
    icon: Globe,
    title: "Browser Native",
    desc: "No installation required. Works perfectly across Chrome, Safari, Firefox, and mobile browsers.",
  },
  {
    icon: CheckCircle2,
    title: "Strict Validation",
    desc: "Instantly pinpoint missing commas, trailing quotes, or malformed characters with line indicators.",
  },
];

const faqs: QNA[] = [
  {
    question: "Is this JSON Formatter secure?",
    answer:
      "Absolutely. Our tool operates entirely on the client-side. This means your data is processed locally in your browser memory and is never transmitted to our servers.",
  },
  {
    question: "Can it handle large JSON files?",
    answer:
      "Yes, our engine is optimized for performance and can handle multi-megabyte JSON files without freezing your browser, thanks to efficient DOM rendering.",
  },
  {
    question: "Does it support JSON5 or YAML?",
    answer:
      "Currently, this specific tool focuses on standard JSON validation and formatting, but it is capable of detecting and reporting syntax errors common in JSON5.",
  },
];

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950  selection:bg-indigo-100 dark:selection:bg-indigo-900">
      {/* Hero Section */}
      {/* Hero Mockup/Preview */}
      <DocPageTitleSection
        codeSnippet={
          <div className="p-6 font-mono text-sm sm:text-base leading-relaxed text-indigo-300">
            <span className="text-indigo-400">{"{"}</span>
            <br />
            &nbsp;&nbsp;<span className="text-violet-400">"status"</span>:{" "}
            <span className="text-emerald-400">"success"</span>,
            <br />
            &nbsp;&nbsp;<span className="text-violet-400">"engine"</span>:{" "}
            <span className="text-emerald-400">"v8-turbo"</span>,
            <br />
            &nbsp;&nbsp;<span className="text-violet-400">
              "features"
            </span>: <span className="text-indigo-400">{"["}</span>
            <br />
            &nbsp;&nbsp;&nbsp;&nbsp;
            <span className="text-emerald-400">"Syntax Highlighting"</span>,
            <br />
            &nbsp;&nbsp;&nbsp;&nbsp;
            <span className="text-emerald-400">"Auto-Fix"</span>
            <br />
            &nbsp;&nbsp;<span className="text-indigo-400">{"]"}</span>
            <br />
            <span className="text-indigo-400">{"}"}</span>
          </div>
        }
        language="JSON"
        routeTo="/tools/json-formatter"
        key={"/tools/json-formatter"}
      />

      {/* Trust & Features Section */}
      <TrustNFeatureSection featureItems={FeatureCardItems} />

      {/* Narrative Section */}
      <section className="py-24 border-t border-slate-100 dark:border-slate-900">
        <div className="container mx-auto px-6 max-w-4xl">
          <article className="prose prose-slate prose-lg dark:prose-invert max-w-none">
            <h2 className="text-4xl font-extrabold tracking-tight mb-8">
              Mastering JSON Data
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400 mb-10 leading-relaxed">
              JSON (JavaScript Object Notation) has become the backbone of the
              modern web. However, raw API responses are often minified and
              impossible to read. Our <strong>online JSON formatter</strong>{" "}
              bridges the gap between machine-efficient data and human-readable
              code.
            </p>

            <div className="bg-indigo-50 dark:bg-indigo-900/20 p-8 rounded-2xl border border-indigo-100 dark:border-indigo-800 mb-12">
              <h3 className="text-indigo-900 dark:text-indigo-200 mt-0">
                Why Formatting Matters
              </h3>
              <p className="text-indigo-800/80 dark:text-indigo-300/80 mb-0">
                Correct formatting isn't just about "beautification." It's about
                reducing the cognitive load required to debug complex API
                responses. Proper indentation reveals the relationship between
                parent and child objects instantly, saving hours of developer
                time.
              </p>
            </div>

            <h3 className="text-2xl font-bold">
              Pro-Tip: Minification for Production
            </h3>
            <p>
              While formatting is great for debugging, minification is essential
              for performance. By removing whitespace and newlines, you can
              reduce JSON file sizes by up to 20-30%, resulting in faster load
              times for your users.
            </p>
          </article>
        </div>
      </section>

      {/* FAQ Section with Modern Styling */}
      <FAQSection faqs={faqs} />

      {/* Footer CTA */}
      <FooterSection routeTo="/tools/json-formatter" />
    </div>
  );
}
