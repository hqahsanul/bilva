"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard/dashboard-topbar";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { hasAuthenticationHint, hasUsableAccessToken, logout, setAccessToken } from "@/lib/auth";
import { isCrmDemoMode } from "@/lib/crm-demo-mode";
import { cn } from "@/lib/utils";

const SIDEBAR_COLLAPSED_KEY = "bilwa_sidebar_collapsed";

export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (!(hasUsableAccessToken() || hasAuthenticationHint())) {
      router.replace("/login");
      return;
    }
    try {
      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
    } catch {
      // Ignore storage access failures.
    }
    setReady(true);
  }, [router]);

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage access failures.
      }
      return next;
    });
  }

  async function handleLogout() {
    await logout();
    setAccessToken(null);
    router.replace("/login");
  }

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fbfaf6] font-sans text-[#0f5a22]">
        <p className="text-sm font-medium tracking-wide">Loading dashboard…</p>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#fbfaf6] font-sans text-[#1b2320]">
      <div
        className={cn(
          "grid min-h-screen grid-cols-1 transition-[grid-template-columns] duration-200",
          sidebarCollapsed ? "lg:grid-cols-[72px_1fr]" : "lg:grid-cols-[268px_1fr]",
        )}
      >
        <DashboardSidebar
          className="hidden lg:flex"
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
        />
        <div className="min-w-0">
          {isCrmDemoMode() ? (
            <div className="border-b border-[#e8d9a8] bg-[#fff8e6] px-4 py-2 text-center text-[12.5px] font-medium text-[#6b5310] sm:px-5">
              Demo mode — static sample data. Changes stay in this browser session only.
            </div>
          ) : null}
          <DashboardTopbar onOpenNav={() => setMobileNavOpen(true)} onLogout={handleLogout} />
          {children}
        </div>
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-[268px] p-0">
          <DashboardSidebar className="h-full w-full border-0" showCollapseToggle={false} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
