'use client';

import { ChevronRight, FileDiff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getToolsByCategory, TOOL_CATEGORIES } from '@/data/tools.registry';

type NavItem = {
  name: string;
  href: string;
  icon?: React.ElementType;
  current?: boolean;
  children?: { name: string; href: string; current?: boolean }[];
};

/**
 * Generate navigation from tools registry
 * This ensures Sidebar stays in sync with the single source of truth
 */
function generateNavigation(): NavItem[] {
  const toolsByCategory = getToolsByCategory();
  const navigation: NavItem[] = [];

  // Add Docs link
  navigation.push({
    name: 'Documentation',
    href: '/docs',
    current: false,
  });

  // Add Diff Checker as standalone top-level item
  const diffChecker = toolsByCategory['development']?.find((t) => t.id === 'diffchecker');
  if (diffChecker) {
    navigation.push({
      name: diffChecker.name,
      href: diffChecker.route,
      current: false,
      icon: FileDiff,
    });
  }

  // Add Formatters category
  if (toolsByCategory['formatters']?.length > 0) {
    navigation.push({
      name: TOOL_CATEGORIES.formatters.title,
      href: '#',
      current: true,
      children: toolsByCategory['formatters'].map((tool) => ({
        name: tool.shortName || tool.name,
        href: tool.route,
        current: false,
      })),
    });
  }

  // Add Converters category
  if (toolsByCategory['converters']?.length > 0) {
    navigation.push({
      name: TOOL_CATEGORIES.converters.title,
      href: '#',
      current: false,
      children: toolsByCategory['converters'].map((tool) => ({
        name: tool.shortName || tool.name,
        href: tool.route,
      })),
    });
  }

  // Add Data & Security category
  if (toolsByCategory['data-security']?.length > 0) {
    navigation.push({
      name: TOOL_CATEGORIES['data-security'].title,
      href: '#',
      current: false,
      children: toolsByCategory['data-security'].map((tool) => ({
        name: tool.shortName || tool.name,
        href: tool.route,
      })),
    });
  }

  return navigation;
}

const STORAGE_KEY = 'devswifttools-sidebar-state';

interface SidebarProps {
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({ isMobileOpen = false, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navigation = generateNavigation();

  // Default state - must match server render to avoid hydration mismatch
  const defaultOpenSections = {
    [TOOL_CATEGORIES.formatters.title]: true,
    [TOOL_CATEGORIES['data-security'].title]: false,
    [TOOL_CATEGORIES.converters.title]: false,
  };

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(defaultOpenSections);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load saved state from localStorage after hydration
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setOpenSections(JSON.parse(saved));
      } catch (e) {
        // Keep defaults
      }
    }
    setIsHydrated(true);
  }, []);

  // Persist sidebar state to localStorage (only after hydration)
  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(openSections));
    }
  }, [openSections, isHydrated]);

  // Auto-expand sections when navigating to a tool in that section
  useEffect(() => {
    if (!pathname) return;

    navigation.forEach((item) => {
      if (item.children) {
        const isChildActive = item.children.some((child) => child.href === pathname);
        if (isChildActive && !openSections[item.name]) {
          setOpenSections((prev) => ({
            ...prev,
            [item.name]: true,
          }));
        }
      }
    });
  }, [pathname, navigation, openSections]);

  const toggleSection = (name: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };

  const handleNavigation = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    // Prevent navigation if already on the same page
    if (pathname === href) {
      e.preventDefault();
      return;
    }

    // Close mobile drawer on navigation
    if (onMobileClose) {
      onMobileClose();
    }
  };

  // Helper for conditional classes
  const cn = (...classes: (string | undefined | null | false)[]) =>
    classes.filter(Boolean).join(' ');

  const isActive = (href: string) => pathname === href;

  const sidebarContent = (
    <nav className="flex flex-1 flex-col">
      <ul role="list" className="flex flex-1 flex-col gap-y-7">
        <li>
          <ul role="list" className="-mx-2 space-y-1">
            {navigation.map((item) => (
              <li key={item.name}>
                {!item.children ? (
                  // 1. STANDARD ITEM (e.g. Documentation, Diff Checker)
                  <Link
                    href={item.href}
                    onClick={(e) => handleNavigation(e, item.href)}
                    className={cn(
                      isActive(item.href)
                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400'
                        : 'text-gray-700 hover:bg-gray-50 hover:text-indigo-600 dark:text-gray-400 dark:hover:bg-[#1e293b] dark:hover:text-white',
                      'group flex gap-x-3 items-center rounded-md p-2 text-sm font-semibold leading-6 transition-colors duration-200'
                    )}
                  >
                    {item.icon && (
                      <item.icon
                        className={cn(
                          isActive(item.href)
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-gray-400 group-hover:text-indigo-600 dark:text-gray-500 dark:group-hover:text-white',
                          'h-4 w-4 shrink-0 transition-colors duration-200'
                        )}
                        aria-hidden="true"
                      />
                    )}
                    {item.name}
                  </Link>
                ) : (
                  // 2. EXPANDABLE GROUP (e.g. Formatters, Converters)
                  <div>
                    <button
                      onClick={() => toggleSection(item.name)}
                      className={cn(
                        'flex w-full items-center gap-x-3 rounded-md p-2 text-left text-sm font-semibold leading-6 hover:bg-gray-50 dark:hover:bg-[#1e293b] transition-colors duration-200',
                        'text-gray-700 dark:text-gray-400 dark:hover:text-white'
                      )}
                    >
                      <ChevronRight
                        className={cn(
                          openSections[item.name] ? 'rotate-90 text-gray-500' : 'text-gray-400',
                          'h-4 w-4 shrink-0 transition-transform duration-200 ease-in-out'
                        )}
                        aria-hidden="true"
                      />
                      {item.name}
                    </button>

                    <div
                      className={cn(
                        'overflow-hidden transition-all duration-300 ease-in-out',
                        openSections[item.name] ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                      )}
                    >
                      <ul className="mt-1 px-2 space-y-1">
                        {item.children.map((subItem) => (
                          <li key={subItem.name}>
                            <Link
                              href={subItem.href}
                              onClick={(e) => handleNavigation(e, subItem.href)}
                              className={cn(
                                'block rounded-md py-2 pl-9 pr-2 text-sm leading-6 transition-colors duration-200',
                                isActive(subItem.href)
                                  ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 font-medium'
                                  : 'text-gray-700 hover:bg-gray-50 hover:text-indigo-600 dark:text-gray-400 dark:hover:bg-[#1e293b] dark:hover:text-white'
                              )}
                            >
                              {subItem.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </li>

        <li className="mt-auto"></li>
      </ul>
    </nav>
  );

  // Mobile drawer
  if (isMobileOpen) {
    return (
      <>
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={onMobileClose}
        />

        {/* Drawer */}
        <div className="fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#0B1120] border-r border-slate-200/60 dark:border-white/15 lg:hidden transform transition-transform duration-300 ease-out">
          {/* Header */}
          <div className="flex items-center justify-between h-14 px-4 border-b border-slate-200/60 dark:border-white/15">
            <span className="text-sm font-semibold text-slate-900 dark:text-gray-100">
              Navigation
            </span>
            <button
              onClick={onMobileClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-md transition-colors"
              aria-label="Close menu"
            >
              <X size={18} className="text-gray-500 dark:text-gray-400" />
            </button>
          </div>

          {/* Content */}
          <div className="flex grow py-4 flex-col gap-y-5 overflow-y-auto h-[calc(100vh-3.5rem)] px-6">
            {sidebarContent}
          </div>
        </div>
      </>
    );
  }

  // Desktop sidebar
  return (
    <div className="flex grow py-4 flex-col gap-y-5 overflow-y-auto h-full px-6 w-56 border-r border-slate-200/60 dark:border-white/15">
      {sidebarContent}
    </div>
  );
}
