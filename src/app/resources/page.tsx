import { Metadata } from "next";
import { Download, FileText, FileCode, Star, Eye } from "lucide-react";
import { SITE_CONFIG } from "@/lib/seo/metadata";
import { Footer } from "@/components/common/Footer";
import { RESOURCE_COLLECTIONS, type Resource } from "@/data/resources.registry";

export const metadata: Metadata = {
  title: "Free Downloads: System Design & Go Books | DevSwiftTools",
  description:
    "Download free PDFs: a complete system design textbook with case studies on payments, realtime, marketplaces and more, plus Go fundamentals, internals and a 30-day concurrency roadmap.",
  keywords: [
    "system design pdf",
    "system design book download",
    "golang pdf",
    "go concurrency roadmap",
    "free developer ebooks",
  ],
  alternates: { canonical: `${SITE_CONFIG.url}/resources` },
};

function fileName(path: string) {
  return path.split("/").pop() ?? path;
}

function ResourceCard({ resource }: { resource: Resource }) {
  const Icon = resource.format === "PDF" ? FileText : FileCode;
  return (
    <div
      className={`group flex flex-col rounded-2xl border bg-white dark:bg-slate-900/60 p-5 transition-all hover:shadow-lg ${
        resource.featured
          ? "border-indigo-500/40 sm:col-span-2"
          : "border-slate-200 dark:border-slate-800 hover:border-indigo-500/40"
      }`}
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="shrink-0 rounded-lg bg-indigo-500/10 p-2 text-indigo-600 dark:text-indigo-400">
          <Icon size={20} />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {resource.title}
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {resource.description}
          </p>
        </div>
        {resource.featured && (
          <Star size={16} className="ml-auto shrink-0 text-amber-500 fill-amber-500" aria-label="Featured" />
        )}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {resource.format} · {resource.size}
        </span>
        <div className="flex items-center gap-2">
          {resource.format === "PDF" && (
            <a
              href={resource.file}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Eye size={14} /> View
            </a>
          )}
          <a
            href={resource.file}
            download={fileName(resource.file)}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Download size={14} /> Download
          </a>
        </div>
      </div>
    </div>
  );
}

export default function ResourcesPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120]">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-16">
        <header className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100">
            Free Downloads
          </h1>
          <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
            System design and Go study material. Free to download, no sign-in needed.
          </p>
        </header>

        {RESOURCE_COLLECTIONS.map((collection) => (
          <section key={collection.id} id={collection.id} className="mb-12 scroll-mt-20">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {collection.title}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{collection.description}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {collection.resources.map((r) => (
                <ResourceCard key={r.id} resource={r} />
              ))}
            </div>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
