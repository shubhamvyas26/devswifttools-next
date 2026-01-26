"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Footer } from "@/components/common/Footer";
import Sidebar from "@/components/common/Sidebar";

interface ToolsLayoutProps {
  children: React.ReactNode;
}

export default function ToolsLayout({ children }: ToolsLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="selection:bg-indigo-500/40">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block mt-14 fixed inset-y-0 z-50 dark:bg-[#0B1120]">
        <Sidebar />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <Sidebar
          isMobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Menu Toggle Button */}
      <button
        onClick={() => setMobileMenuOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 p-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg transition-colors"
        aria-label="Open menu"
      >
        <Menu size={24} />
      </button>

      {/* Main Content */}
      <main className="lg:ml-56 flex flex-col bg-white dark:bg-[#0B1120] antialiased relative">
        <div className="flex flex-col p-4 w-full">{children}</div>
        <Footer />
      </main>
    </div>
  );
}
