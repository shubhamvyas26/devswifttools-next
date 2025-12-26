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
import {
  FeatureItem,
  TrustNFeatureSection,
} from "@/components/formatters/TrustNFeatureSection";
import { FAQSection, QNA } from "@/components/formatters/FNQ";
import { FooterSection } from "@/components/formatters/FooterSection";
/**
 * Enhanced SEO Landing Page: YAML Formatter Online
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
    desc: "Optimized algorithms handle complex nested structures and large configuration files without lag or browser freezing.",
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
    desc: "Instantly pinpoint indentation errors, invalid syntax, or malformed structures with precise line indicators.",
  },
];

const faqs: QNA[] = [
  {
    question: "Is this YAML Formatter secure?",
    answer:
      "Absolutely. Our tool operates entirely on the client-side. This means your data is processed locally in your browser memory and is never transmitted to our servers.",
  },
  {
    question: "Can it handle large YAML files?",
    answer:
      "Yes, our engine is optimized for performance and can handle multi-megabyte YAML configuration files without freezing your browser, thanks to efficient DOM rendering.",
  },
  {
    question: "Can it convert between YAML and JSON?",
    answer:
      "Yes! Our tool includes bidirectional conversion between YAML and JSON formats, making it easy to work with different configuration file formats.",
  },
];

export default function YamlFormatterDocPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950  selection:bg-indigo-100 dark:selection:bg-indigo-900">
      {/* Hero Section */}
      <DocPageTitleSection
        language="YAML"
        routeTo="/tools/yaml-formatter"
        codeSnippet={
          <div className="p-6 font-mono text-sm sm:text-base leading-relaxed text-indigo-300">
            <span className="text-violet-400">status</span>:{" "}
            <span className="text-emerald-400">success</span>
            <br />
            <span className="text-violet-400">engine</span>:{" "}
            <span className="text-emerald-400">yaml-parser</span>
            <br />
            <span className="text-violet-400">features</span>:<br />
            &nbsp;&nbsp;-{" "}
            <span className="text-emerald-400">Syntax Highlighting</span>
            <br />
            &nbsp;&nbsp;- <span className="text-emerald-400">YAML to JSON</span>
            <br />
            &nbsp;&nbsp;-{" "}
            <span className="text-emerald-400">Auto-Validation</span>
            <br />
            <span className="text-violet-400">performance</span>:<br />
            &nbsp;&nbsp;<span className="text-indigo-400">fast</span>:{" "}
            <span className="text-white">true</span>
            <br />
            &nbsp;&nbsp;<span className="text-indigo-400">secure</span>:{" "}
            <span className="text-white">true</span>
          </div>
        }
      />

      {/* Trust & Features Section */}
      <TrustNFeatureSection featureItems={FeatureCardItems} />

      {/* Narrative Section */}
      <section className="py-24 border-t border-slate-100 dark:border-slate-900">
        <div className="container mx-auto px-6 max-w-4xl">
          <article className="prose prose-slate prose-lg dark:prose-invert max-w-none">
            <h2 className="text-4xl font-extrabold tracking-tight mb-8">
              Mastering YAML Configuration
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-400 mb-10 leading-relaxed">
              YAML (YAML Ain't Markup Language) has become the standard for
              configuration files in DevOps, CI/CD, and cloud-native
              applications. However, YAML's indentation-sensitive syntax can be
              tricky. Our <strong>online YAML formatter</strong> bridges the gap
              between error-prone manual editing and perfectly structured
              configuration files.
            </p>

            <div className="bg-indigo-50 dark:bg-indigo-900/20 p-8 rounded-2xl border border-indigo-100 dark:border-indigo-800 mb-12">
              <h3 className="text-indigo-900 dark:text-indigo-200 mt-0">
                Why Formatting Matters
              </h3>
              <p className="text-indigo-800/80 dark:text-indigo-300/80 mb-0">
                Correct formatting isn't just about "beautification." YAML's
                strict indentation rules mean a single misplaced space can break
                your entire configuration. Proper formatting reveals the
                hierarchical structure instantly and prevents deployment
                failures, saving hours of debugging time.
              </p>
            </div>

            <h3 className="text-2xl font-bold">
              Pro-Tip: YAML to JSON Conversion
            </h3>
            <p>
              Need to work with APIs that only accept JSON? Our bidirectional
              converter lets you write in human-friendly YAML and instantly
              convert to JSON for programmatic use. This workflow combines
              YAML's readability with JSON's universal compatibility.
            </p>
          </article>
        </div>
      </section>

      {/* FAQ Section with Modern Styling */}
      <FAQSection faqs={faqs} />
      {/* Footer CTA */}
      <FooterSection routeTo="/tools/yaml-formatter" />
    </div>
  );
}
