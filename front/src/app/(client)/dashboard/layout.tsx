"use client";

import AuthGuard from "@/components/shared/AuthGuard";
import AppHeader from "@/components/shared/AppHeader";
import DashboardNav from "@/components/shared/DashboardNav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="min-h-screen flex flex-col">
        <AppHeader />

        <div className="flex flex-1">
          <nav className="w-52 shrink-0 border-r bg-muted/30 p-4 hidden md:flex flex-col gap-1">
            <DashboardNav />
          </nav>

          <main className="flex-1 p-4 md:p-6 max-w-4xl">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
