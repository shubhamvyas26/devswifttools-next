"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession } from "next-auth/react";
import {
  FileText,
  Code2,
  Shuffle,
  Database,
  Info,
  FileDiff,
  MessageSquare,
  Settings,
  LogIn,
  Download,
} from "lucide-react";
import { ProfileDropdown } from "../auth/ProfileDropdown";
import { LoginDialog } from "../auth/LoginDialog";
import { SettingsDialog } from "./SettingsDialog";
import { AboutDialog } from "./AboutDialog";
import Image from "next/image";

/**
 * Navbar Component
 *
 * Compact, professional navigation bar with primary links
 * If logged in: Shows profile dropdown with all options
 * If NOT logged in: Shows About and Settings buttons + Sign In
 */
export function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showAboutDialog, setShowAboutDialog] = useState(false);

  const navLinks = [
    { href: "/docs", label: "Docs", icon: FileText },
    { href: "/formatters", label: "Formatters", icon: Code2 },
    { href: "/converters", label: "Converters", icon: Shuffle },
    { href: "/generators", label: "Generator", icon: Database },
    { href: "/interview", label: "Interview", icon: MessageSquare },
    { href: "/tools/diffchecker", label: "Diff Checker", icon: FileDiff },
    { href: "/resources", label: "Downloads", icon: Download },
  ];

  const isActive = (href: string) => {
    if (href === "/docs") return pathname === "/docs";
    if (href === "/formatters") return pathname?.startsWith("/tools/") && (pathname?.includes("formatter") || pathname?.includes("diff"));
    if (href === "/converters") return pathname?.startsWith("/tools/") && (pathname?.includes("convert") || pathname?.includes("to-"));
    if (href === "/interview") return pathname?.startsWith("/interview");
    return pathname === href;
  };

  const isLoggedIn = !!session?.user;

  return (
    <nav className="h-12 fixed top-0 w-full bg-slate-50 dark:bg-[#0B1120] backdrop-blur-xl border-b border-slate-200/60 dark:border-white/15 z-50">
        <div className="h-full max-w-360 mx-auto px-4 sm:px-6 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="relative flex items-center justify-center w-7 h-7 group-hover:scale-105 transition-transform">
              <Image src="/images/android-chrome-512x512.png" alt="DevSwiftTools" width={24} height={24} className="w-6 h-6 rounded" />
            </div>
            <span className="text-[16px] font-black font-audiowide tracking-tight text-slate-700 dark:text-gray-100">
              devswift<span className="text-indigo-600">tools</span>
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

          <div className="flex items-center gap-1">
            {isLoggedIn ? (
              /* LOGGED IN: Show only Profile Dropdown */
              <ProfileDropdown
                onSettingsClick={() => setShowSettingsDialog(true)}
                onAboutClick={() => setShowAboutDialog(true)}
              />
            ) : (
              /* NOT LOGGED IN: Show About, Settings, and Sign In buttons */
              <>
                <Link
                  href={"/about"}
                  className="p-1.5 rounded-xl transition-colors duration-200 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="About"
                >
                  <Info size={18} />
                </Link>

                <Link
                  href={"/settings"}
                  className="p-1.5 rounded-xl transition-colors duration-200 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Settings"
                >
                  <Settings size={18} />
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>
  );
}
