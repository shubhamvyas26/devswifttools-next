import React from "react";
import {
  Github,
  Linkedin,
  ChevronRight,
  ShieldCheck,
  FileText,
  Mail,
} from "lucide-react";
import { getToolsByCategory, TOOL_CATEGORIES } from "@/data/tools.registry";
import Link from "next/link";
import Image from "next/image";

/**
 * Generate footer tool groups from registry
 * This ensures Footer stays in sync with the single source of truth
 */
function generateToolGroups() {
  const toolsByCategory = getToolsByCategory();

  return [
    {
      title: TOOL_CATEGORIES.formatters.title,
      links:
        toolsByCategory["formatters"]?.map((tool) => ({
          name: tool.shortName || tool.name,
          href: tool.route,
          badge: tool.badge,
        })) || [],
    },
    {
      title: TOOL_CATEGORIES.converters.title,
      links:
        toolsByCategory["converters"]?.map((tool) => ({
          name: tool.shortName || tool.name,
          href: tool.route,
          badge: tool.badge,
        })) || [],
    },
    {
      title: TOOL_CATEGORIES["data-security"].title,
      links:
        toolsByCategory["data-security"]?.map((tool) => ({
          name: tool.shortName || tool.name,
          href: tool.route,
          badge: tool.badge,
        })) || [],
    },
    {
      title: TOOL_CATEGORIES.development.title,
      links:
        toolsByCategory["development"]?.map((tool) => ({
          name: tool.shortName || tool.name,
          href: tool.route,
          badge: tool.badge,
        })) || [],
    },
  ];
}

export const Footer = () => {
  const currentYear = new Date().getFullYear();
  const TOOL_GROUPS = generateToolGroups();

  return (
    <footer className="w-full transition-colors duration-300">
      {/* SECTION 1: ALL TOOLS DIRECTORY */}
      <div className="border-t border-slate-200/60 dark:border-white/15">
        <div className="max-w-300 mx-auto px-6 py-16">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12">
            {TOOL_GROUPS.map((group) => (
              <div key={group.title} className="flex flex-col gap-4">
                <h5 className=" font-bold text-sm uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                  {group.title}
                </h5>
                <ul className="flex flex-col gap-2.5">
                  {group.links.map((link) => (
                    <li key={link.name}>
                      <Link
                        href={link.href}
                        className="group flex items-center text-gray-700 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-all"
                      >
                        <ChevronRight
                          size={12}
                          className="mr-0 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:mr-1.5 transition-all text-indigo-500"
                        />
                        {link.name}
                        {link.badge && (
                          <span className="ml-2 px-1.5 py-0.5 font-black bg-orange-100 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 rounded-full uppercase">
                            {link.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 2: BRAND & CORE LINKS */}
      <div className="border-t border-slate-200/60 dark:border-white/15 bg-slate-50/50 dark:bg-white/1">
        <div className="max-w-300 mx-auto px-4 py-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
            <div className="max-w-md space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg">
                  <Image
                    src="/images/android-chrome-512x512.png"
                    alt="DevSwiftTools"
                    className="w-8 h-8 rounded"
                    width={32}
                    height={32}
                  />
                </div>
                 <span className="text-[16px] font-black font-audiowide tracking-tight text-slate-700 dark:text-gray-100">
                  devswift<span className="text-indigo-600">tools</span>
                </span>
              </div>
              <p className="leading-relaxed text-gray-700 dark:text-gray-400">
                The ultimate Swiss Army Knife for developers. Fast, client-side
                processing, and privacy-first tools designed to speed up your
                daily workflow.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 lg:gap-12">
              <Link href="/privacy" className="group flex items-center gap-3">
                <div className="p-2.5 rounded-xl border border-slate-200/60 dark:border-white/15 bg-white dark:bg-white/5 group-hover:border-indigo-500/50 transition-colors">
                  <ShieldCheck
                    size={18}
                    className="text-gray-700 dark:text-gray-400 group-hover:text-indigo-500"
                  />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-gray-100">
                    Privacy
                  </div>
                  <div className=" text-gray-700 dark:text-gray-400">
                    Your data stays local
                  </div>
                </div>
              </Link>
              <Link href="/terms" className="group flex items-center gap-3">
                <div className="p-2.5 rounded-xl border border-slate-200/60 dark:border-white/15 bg-white dark:bg-white/5 group-hover:border-indigo-500/50 transition-colors">
                  <FileText
                    size={18}
                    className="text-gray-700 dark:text-gray-400 group-hover:text-indigo-500"
                  />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-gray-100">
                    Terms
                  </div>
                  <div className=" text-gray-700 dark:text-gray-400">
                    Simple and fair
                  </div>
                </div>
              </Link>
              <Link
                href="mailto:devswifttools@gmail.com"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3"
              >
                <div className="p-2.5 rounded-xl border border-slate-200/60 dark:border-white/15 bg-white dark:bg-white/5 group-hover:border-indigo-500/50 transition-colors">
                  <Mail
                    size={18}
                    className="text-gray-700 dark:text-gray-400 group-hover:text-indigo-500"
                  />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-gray-100">
                    Contact
                  </div>
                  <div className=" text-gray-700 dark:text-gray-400">
                    Get in touch
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div className="text-sm ">
        <div className="max-w-300 mx-auto p-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2 text-gray-700 dark:text-gray-400">
              <span className="font-audiowide">© {currentYear} devswifttools</span>
              <span className="text-slate-300 dark:text-slate-800">•</span>
              {/* <span className="flex items-center gap-1.5">
                Made with <Heart size={14} className="text-red-500 fill-red-500" /> for developers
              </span> */}
            </div>

            <div className="flex items-center gap-4">
              {[
                { icon: Mail, href: "mailto:devswifttools@gmail.com" },
                {
                  icon: Github,
                  href: "https://github.com/shubhamvyas26/devswifttools",
                },
                {
                  icon: Linkedin,
                  href: "https://www.linkedin.com/in/shubham-vyas-0659651a3/",
                },
              ].map((social, idx) => (
                <Link
                  key={idx}
                  href={social.href}
                  target={social.icon !== Mail ? "_blank" : undefined}
                  rel={social.icon !== Mail ? "noopener noreferrer" : undefined}
                  className="text-gray-700 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-white transition-colors"
                >
                  <social.icon size={18} />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
