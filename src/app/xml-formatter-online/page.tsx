import React from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Code2,
  Maximize2,
  Cpu,
  Globe,
} from "lucide-react";
import { DocPageTitleSection } from "@/components/formatters/DocPageHeroSection";
import { FAQSection, QNA } from "@/components/formatters/FNQ";
import {
  FeatureItem,
  TrustNFeatureSection,
} from "@/components/formatters/TrustNFeatureSection";
import { FooterSection } from "@/components/formatters/FooterSection";

/**
 * Enhanced SEO Landing Page: XML Formatter Online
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
    desc: "Optimized algorithms handle deep-nested XML elements and large documents without lag or browser freezing.",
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
    question: "Is this XML Formatter secure?",
    answer:
      "Absolutely. Our tool operates entirely on the client-side. This means your data is processed locally in your browser memory and is never transmitted to our servers.",
  },
  {
    question: "Can it handle large XML files?",
    answer:
      "Yes, our engine is optimized for performance and can handle multi-megabyte XML files without freezing your browser, thanks to efficient DOM rendering.",
  },
  {
    question: "Does it support XML Schema validation?",
    answer:
      "Currently, this specific tool focuses on standard XML formatting and validation, but it is capable of detecting and reporting syntax errors common in XML.",
  },
];

export default function XMLFormatterDocPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950  selection:bg-indigo-100 dark:selection:bg-indigo-900">
      {/* Hero Section */}
      <DocPageTitleSection
        language="XML"
        routeTo="/tools/xml-formatter"
        codeSnippet={
          <div className="p-6 font-mono text-sm sm:text-base leading-relaxed text-indigo-300">
            <span className="text-violet-400">{"<"}?xml</span>{" "}
            <span className="text-indigo-400">version</span>=
            <span className="text-emerald-400">"1.0"</span>?{">"}
            <br />
            <span className="text-violet-400">
              {"<"}response{">"}
            </span>
            <br />
            &nbsp;&nbsp;
            <span className="text-violet-400">
              {"<"}status{">"}
            </span>
            <span className="text-white">success</span>
            <span className="text-violet-400">
              {"</"}status{">"}
            </span>
            <br />
            &nbsp;&nbsp;
            <span className="text-violet-400">
              {"<"}features{">"}
            </span>
            <br />
            &nbsp;&nbsp;&nbsp;&nbsp;
            <span className="text-violet-400">
              {"<"}item{">"}
            </span>
            <span className="text-white">Syntax Highlighting</span>
            <span className="text-violet-400">
              {"</"}item{">"}
            </span>
            <br />
            &nbsp;&nbsp;&nbsp;&nbsp;
            <span className="text-violet-400">
              {"<"}item{">"}
            </span>
            <span className="text-white">Auto-Fix</span>
            <span className="text-violet-400">
              {"</"}item{">"}
            </span>
            <br />
            &nbsp;&nbsp;
            <span className="text-violet-400">
              {"</"}features{">"}
            </span>
            <br />
            <span className="text-violet-400">
              {"</"}response{">"}
            </span>
          </div>
        }
      />
      <TrustNFeatureSection featureItems={FeatureCardItems} />

      {/* Narrative Section */}
      <section className="py-24 border-t border-slate-100 dark:border-slate-900">
        <div className="container mx-auto px-6 max-w-4xl">
          <article className="prose prose-slate prose-lg dark:prose-invert max-w-none">
            <h2 className="text-4xl font-extrabold tracking-tight mb-8">
              Mastering XML Data
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400 mb-10 leading-relaxed">
              XML (Extensible Markup Language) remains essential for
              configuration files, data interchange, and legacy systems.
              However, raw XML is often minified and impossible to read. Our{" "}
              <strong>online XML formatter</strong> bridges the gap between
              machine-efficient data and human-readable markup.
            </p>

            <div className="bg-indigo-50 dark:bg-indigo-900/20 p-8 rounded-2xl border border-indigo-100 dark:border-indigo-800 mb-12">
              <h3 className="text-indigo-900 dark:text-indigo-200 mt-0">
                Why Formatting Matters
              </h3>
              <p className="text-indigo-800/80 dark:text-indigo-300/80 mb-0">
                Correct formatting isn't just about "beautification." It's about
                reducing the cognitive load required to debug complex
                configuration files and data structures. Proper indentation
                reveals the relationship between parent and child elements
                instantly, saving hours of developer time.
              </p>
            </div>

            <h3 className="text-2xl font-bold">
              Pro-Tip: Minification for Production
            </h3>
            <p>
              While formatting is great for debugging, minification is essential
              for performance. By removing whitespace and newlines, you can
              reduce XML file sizes by up to 20-30%, resulting in faster
              transmission and parsing for your applications.
            </p>
          </article>
        </div>
      </section>

      {/* FAQ Section with Modern Styling */}
      <FAQSection faqs={faqs} />
      {/* Footer CTA */}
      <FooterSection routeTo="/tools/xml-formatter" />
    </div>
  );
}
