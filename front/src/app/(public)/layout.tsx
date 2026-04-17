"use client";

import AppHeader from "@/components/shared/AppHeader";
import DashboardNav from "@/components/shared/DashboardNav";
import { useAuthStore } from "@/stores/auth";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, _hasHydrated } = useAuthStore();
  const authed = _hasHydrated && isAuthenticated();

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      {authed ? (
        <div className="flex flex-1">
          <nav className="w-52 shrink-0 border-r bg-muted/30 p-4 hidden md:flex flex-col gap-1">
            <DashboardNav />
          </nav>
          <main className="flex-1">{children}</main>
        </div>
      ) : (
        <div className="flex-1">{children}</div>
      )}
    </div>
  );
}
