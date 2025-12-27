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
  FileDiff,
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
    { href: "/tools/diffchecker", label: "Diff Checker", icon: FileDiff },
  ];

  const isActive = (href: string) => {
    if (href === "/docs") return pathname === "/docs";
    if (href === "/formatters") return pathname?.startsWith("/tools/") && (pathname?.includes("formatter") || pathname?.includes("diff"));
    if (href === "/converters") return pathname?.startsWith("/tools/") && (pathname?.includes("convert") || pathname?.includes("to-"));
    return pathname === href;
  };

  return (
    <nav className="h-14 fixed top-0 w-full bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border-b border-slate-200/60 dark:border-white/15 z-50">
      <div className="h-full max-w-360 mx-auto px-4 sm:px-6 flex items-center justify-between">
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

        <div className="flex">
          {/* Settings Link */}
        <NavItem label="About" icon={Info} routeTo="/about" active={pathname === "/about"} />
        <NavItem label="Settings" icon={Settings} routeTo="/settings" active={pathname === "/settings"} />
        </div>
      </div>
    </nav>
  );
}


const NavItem = ({ icon: Icon, label, active, routeTo }) => {
  return (
    <div className="relative group flex flex-col items-center">
      {/* Icon Button */}
      <Link
        href={routeTo}
        className={`
          p-3 rounded-xl transition-colors duration-200
          ${
            active
              ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20"
              : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          }
        `}
      >
        <Icon size={18} />
      </Link>

      {/* Tooltip - Positioned at Bottom */}
      <div className="absolute top-full mt-2 flex flex-col items-center invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-200 z-50 pointer-events-none">
        {/* Arrow */}
        <div className="w-2 h-2 rotate-45 bg-slate-800 dark:bg-slate-200 -mb-1"></div>
        {/* Label */}
        <div className="bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 text-[11px] font-medium px-2.5 py-1 rounded-md shadow-xl whitespace-nowrap">
          {label}
        </div>
      </div>
    </div>
  );
};