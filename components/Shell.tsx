
"use client";

import { useState } from "react";
import { Menu } from "react-feather";
import clsx from "clsx";
import { Sidebar } from "./Sidebar";

export function Shell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-ss-bg text-[var(--ss-text)]">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />

      {/* Main content — shifts based on sidebar width */}
      <div
        className={clsx(
          "flex flex-col min-h-screen transition-[margin-left] duration-300 ease-in-out",
          collapsed ? "md:ml-[64px]" : "md:ml-[220px]"
        )}
      >
        {/* Mobile topbar */}
        <div className="sticky top-0 z-20 flex items-center md:hidden px-4 py-3 border-b border-[var(--ss-border)] bg-ss-sidebar backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="text-[var(--ss-text2)] hover:text-[var(--ss-text)] transition"
            aria-label="Abrir menú"
          >
            <Menu size={22} />
          </button>
          <span className="ml-3 text-sm font-semibold text-[var(--ss-text)]">
            EV-MUSADE
          </span>
        </div>

        {/* Hide on mobile — handled inline above */}
        <div className="hidden md:block" />

        <main className="flex-1 p-5 md:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
