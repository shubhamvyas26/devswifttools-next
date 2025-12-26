"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Settings,
  FileText,
  Code2,
  Shuffle,
  Database,
  Info,
} from "lucide-react";

/**
 * Navbar Component
 *
 * Compact, professional navigation bar with primary links
 * Theme toggle moved to Settings page for cleaner UX
 */
export function Navbar() {
  const pathname = usePathname();

  const navLinks = [
    { href: "/docs", label: "Docs", icon: FileText },
    { href: "/formatters", label: "Formatters", icon: Code2 },
    { href: "/converters", label: "Converters", icon: Shuffle },
    { href: "/generators", label: "Generator", icon: Database },
    { href: "/about", label: "About", icon: Info },
  ];

  const isActive = (href: string) => {
    if (href === "/docs") return pathname === "/docs";
    if (href === "/formatters") return pathname?.startsWith("/tools/") && (pathname?.includes("formatter") || pathname?.includes("diff"));
    if (href === "/converters") return pathname?.startsWith("/tools/") && (pathname?.includes("convert") || pathname?.includes("to-"));
    return pathname === href;
  };

  return (
    <nav className="h-14 fixed top-0 w-full bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border-b border-slate-200/60 dark:border-white/15 z-50">
      <div className="h-full max-w-300 mx-auto px-4 sm:px-6 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="relative flex items-center justify-center w-7 h-7 group-hover:scale-105 transition-transform">
            <img src="/images/android-chrome-512x512.png" alt="DevSwiftTools" className="w-6 h-6 rounded" />
          </div>
          <span className="text-[16px] font-black font-audiowide tracking-tight text-slate-700 dark:text-gray-100">
            DevSwift<span className="text-indigo-600">Tools</span>
          </span>
        </Link>

        {/* Navigation Links */}
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all
                  ${
                    active
                      ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
                  }
                `}
              >
                <Icon size={16} className="shrink-0" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Settings Link */}
        <Link
          href="/settings"
          className={`
            flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all
            ${
              pathname === "/settings"
                ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
            }
          `}
          title="Settings"
        >
          <Settings size={18} />
          <span className="hidden sm:inline">Settings</span>
        </Link>
      </div>
    </nav>
  );
}
