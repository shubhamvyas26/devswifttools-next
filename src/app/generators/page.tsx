import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Hash,
  Key,
  Database,
  Lock,
  Shield,
  Sparkles,
} from "lucide-react";
import { Footer } from "@/components/common/Footer";

export const metadata: Metadata = {
  title:
    "Free Online Generators - UUID, Password, Mock Data, Base64, Hash | DevSwiftTools",
  description:
    "Free online generator tools for developers. Generate UUIDs, secure passwords, mock data, Base64 encoding, SHA-256 hashes. Privacy-first, instant generation. No registration required.",
  keywords: [
    "uuid generator",
    "guid generator",
    "password generator",
    "mock data generator",
    "fake data generator",
    "base64 encoder",
    "hash generator",
    "sha256 generator",
    "random data generator",
    "secure password generator",
    "uuid v4 generator",
    "online generator tools",
    "developer tools",
    "free generator",
  ],
  openGraph: {
    title: "Free Online Generators for Developers",
    description:
      "Generate UUIDs, passwords, mock data, hashes, and more. Secure, instant, and privacy-first.",
    type: "website",
    url: "https://devswifttools.com/generators",
  },
  alternates: {
    canonical: "https://devswifttools.com/generators",
  },
};

const generators = [
  {
    name: "UUID Generator",
    description:
      "Generate universally unique identifiers (UUID v4) for databases and APIs",
    href: "/tools/uuid-generator",
    icon: Hash,
    keywords: "UUID, GUID, unique ID",
  },
  {
    name: "Password Generator",
    description:
      "Create strong, secure random passwords with customizable options",
    href: "/tools/password-generator",
    icon: Key,
    keywords: "password, security, random",
  },
  {
    name: "Mock Data Generator",
    description: "Generate realistic test data for users, products, and posts",
    href: "/tools/mock-data-generator",
    icon: Database,
    keywords: "mock data, test data, fake data",
  },
  {
    name: "Base64 Encoder",
    description: "Encode text to Base64 or decode Base64 strings instantly",
    href: "/tools/base64-generator",
    icon: Lock,
    keywords: "Base64, encode, decode",
  },
  {
    name: "SHA-256 Hash",
    description: "Generate SHA-256 cryptographic hashes for data integrity",
    href: "/tools/hash-generator",
    icon: Shield,
    keywords: "SHA-256, hash, cryptography",
  },
];

export default function GeneratorsPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
      {/* Background Pattern - Subtle Grid */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>

      <div className="relative z-10 max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-24 space-y-32">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-20 pt-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-semibold tracking-wide uppercase mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Developer Utilities</span>
          </div>

          <h1 className="text-5xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-gray-100 mb-6">
            Free Online Data & Security{" "}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-500 to-cyan-500">
              Generators
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
            Generate{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              UUIDs
            </span>
            , secure{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              passwords
            </span>
            ,{" "}
            <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1 rounded">
              mock data
            </span>
            , hashes, and more instantly. All tools run in your browser - your
            data stays private and secure.
          </p>
        </div>

        {/* Tools Grid - Converted to the new Generator structure */}
        <div
          id="tools-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-24"
        >
          {generators.map((generator) => {
            const Icon = generator.icon;
            return (
              // Replace <Link> with <a> in this environment
              <Link
                key={generator.href}
                href={generator.href}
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

                <div className="mb-4 inline-flex p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 w-fit group-hover:scale-105 transition-transform duration-300">
                  <Icon className="w-6 h-6" />
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-gray-100 mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {generator.name}
                </h3>

                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 flex-grow leading-relaxed">
                  {generator.description}
                </p>

                <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {generator.keywords.split(",")[0]}
                  </span>
                  <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                    Generate now
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Content Section - Replacing Converter content with Generator content */}
        <div className="max-w-4xl mx-auto space-y-20">
          {/* Intro Section */}
          <section className="relative">
            <div className="absolute -left-4 top-0 bottom-0 w-1 bg-linear-to-b from-indigo-500 to-transparent rounded-full hidden md:block"></div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-6">
              Why Use Online Generators?
            </h2>
            <div className="prose prose-lg dark:prose-invert max-w-none text-slate-600 dark:text-slate-400">
              <p>
                Online generators provide instant, reliable random data for
                development, testing, and security purposes. Whether you need
                unique identifiers, secure passwords, test data, or
                cryptographic hashes, our tools generate high-quality results
                without any software installation.
              </p>
            </div>
          </section>

          {/* Features Grid - Replacing old Feature Grid with new List structure and fixing the placeholder */}
          <section>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-10 text-center md:text-left">
              Features of Our Tools
            </h2>
            <ul className="space-y-4 max-w-xl mx-auto md:mx-0 text-slate-600 dark:text-slate-400">
              <li className="flex items-start gap-3 p-3 bg-slate-100/50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-indigo-600 dark:text-indigo-400 mt-1 shrink-0">
                  ✓
                </span>
                <span>
                  <strong>Cryptographically Secure:</strong> Using browser's
                  built-in crypto APIs for true randomness, ensuring data
                  integrity and security.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-slate-100/50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-indigo-600 dark:text-indigo-400 mt-1 shrink-0">
                  ✓
                </span>
                <span>
                  <strong>Instant Generation:</strong> Generate complex data
                  points in milliseconds without relying on slow server
                  requests.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-slate-100/50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-indigo-600 dark:text-indigo-400 mt-1 shrink-0">
                  ✓
                </span>
                <span>
                  <strong>100% Private:</strong> All generation processes occur
                  locally in your browser, guaranteeing your input and output
                  data is never sent to servers.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-slate-100/50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-indigo-600 dark:text-indigo-400 mt-1 shrink-0">
                  ✓
                </span>
                <span>
                  <strong>Customizable Options:</strong> Easily adjust
                  parameters like length, character sets, data types, and format
                  to meet your specific needs.
                </span>
              </li>
              <li className="flex items-start gap-3 p-3 bg-slate-100/50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-indigo-600 dark:text-indigo-400 mt-1 shrink-0">
                  ✓
                </span>
                <span>
                  <strong>No Limits:</strong> Enjoy unlimited generation
                  capabilities for testing, development, and personal security
                  use cases.
                </span>
              </li>
            </ul>
          </section>

          {/* Popular Use Cases List (Refactored from Converters to Generators) */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-gray-100 mb-8 border-b border-slate-200 dark:border-slate-800 pb-4">
              Popular Generator Tools
            </h2>
            <div className="space-y-8">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  UUID Generator - Generate Unique Identifiers
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                  Generate UUID v4 (universally unique identifiers) for database
                  primary keys, API request IDs, session tokens, and file names.
                  Each UUID is statistically unique with 128 bits of randomness.
                  Perfect for distributed systems and microservices.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  Password Generator - Secure Random Passwords
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                  Create strong, cryptographically secure passwords with
                  customizable length and character types. Include uppercase,
                  lowercase, numbers, and special characters. Essential for
                  securing accounts, API keys, and sensitive systems. Generate
                  bulk passwords for team provisioning.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  Mock Data Generator - Realistic Test Data
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                  Generate realistic mock data for testing applications. Create
                  users with names, emails, and ages; products with prices and
                  categories; blog posts with titles and authors. Perfect for
                  populating development databases, testing UI components, and
                  creating demo data.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  Base64 Encoder/Decoder - Encode & Decode Data
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                  Encode text to Base64 format or decode Base64 strings back to
                  readable text. Essential for embedding images in HTML/CSS,
                  encoding API credentials, handling binary data in JSON, and
                  working with data URIs. Supports both encoding and decoding in
                  one tool.
                </p>
              </div>
            </div>
            {/* New section for Common Use Cases in the original request */}
            <h2 className="text-2xl font-bold text-slate-900 dark:text-gray-100 mt-12 mb-8 border-b border-slate-200 dark:border-slate-800 pb-4">
              Common Use Cases
            </h2>
            <div className="space-y-3 text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
              <p>
                <strong>Database Development:</strong> Generate UUIDs for
                primary keys and unique constraints
              </p>
              <p>
                <strong>Security & Auth:</strong> Create secure passwords and
                hash sensitive data
              </p>
              <p>
                <strong>Testing & QA:</strong> Generate mock data to test
                application features
              </p>
              <p>
                <strong>API Development:</strong> Generate request IDs, tokens,
                and test payloads
              </p>
              <p>
                <strong>DevOps:</strong> Create secrets, API keys, and
                configuration values
              </p>
              <p>
                <strong>Data Migration:</strong> Generate unique identifiers for
                data imports
              </p>
            </div>
          </section>

          {/* FAQ Section - Retaining the structure but using the new content */}
          <section className="space-y-6">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-8">
              Frequently Asked Questions
            </h2>
            <div className="grid gap-6">
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Are the generated values truly random?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Yes! We use the browser's crypto.getRandomValues() API, which
                  provides cryptographically strong random numbers. This is the
                  same technology used for generating encryption keys and is
                  suitable for security-critical applications.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Can I trust the password generator for my accounts?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Absolutely. Generated passwords are created using
                  cryptographically secure random number generation. Since all
                  generation happens in your browser, passwords are never
                  transmitted over the network. However, we recommend using a
                  password manager to store generated passwords securely.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-gray-100 mb-2">
                  Will UUIDs ever collide (duplicate)?
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  UUID v4 collision is extremely unlikely. With 122 bits of
                  randomness, you would need to generate billions of UUIDs per
                  second for many years before encountering a duplicate. For
                  practical purposes, UUIDs can be considered unique.
                </p>
              </div>
            </div>
          </section>

          {/* Bottom CTA - Retaining the structure but using the new text */}
          <section className="text-center py-16 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100 mb-4">
              Start Generating Data
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mb-8 max-w-xl mx-auto">
              Choose a generator tool above and create random data instantly.
            </p>
            {/* Replace <a> with <Link> in Next.js */}
            <Link
              href="#tools-grid"
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
            >
              Go to Generators
            </Link>
          </section>
        </div>
      </div>
      <Footer></Footer>
    </div>
  );
}
