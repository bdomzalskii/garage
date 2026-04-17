"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MenuIcon } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { useMaintenanceStuckReservations } from "@/hooks/useAdminReservations";
import AuthGuard from "@/components/shared/AuthGuard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetTrigger, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/reservations", label: "Réservations", badge: "maintenance" as const },
  { href: "/admin/calendar", label: "Calendrier" },
  { href: "/admin/users", label: "Utilisateurs" },
  { href: "/admin/bridges", label: "Ponts" },
  { href: "/admin/equipment", label: "Équipements" },
  { href: "/admin/interventions", label: "Interventions" },
  { href: "/admin/schedule", label: "Horaires" },
  { href: "/admin/pricing", label: "Tarifs" },
  { href: "/admin/gift-cards", label: "Cartes cadeaux" },
  { href: "/admin/gallery", label: "Galerie" },
  { href: "/admin/faq", label: "FAQ" },
];

function initials(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase();
}

function AdminNavLinks({
  pathname,
  stuckCount,
  onClick,
}: {
  pathname: string;
  stuckCount: number;
  onClick?: () => void;
}) {
  return (
    <>
      {NAV_ITEMS.map(({ href, label, badge }) => (
        <Link
          key={href}
          href={href}
          onClick={onClick}
          className={cn(
            "flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
            pathname === href
              ? "bg-accent text-accent-foreground font-medium"
              : "text-muted-foreground"
          )}
        >
          <span>{label}</span>
          {badge === "maintenance" && stuckCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-semibold text-destructive-foreground">
              {stuckCount}
            </span>
          )}
        </Link>
      ))}
      <Separator className="my-2" />
      <Link
        href="/dashboard"
        onClick={onClick}
        className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
      >
        &larr; Espace client
      </Link>
    </>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { data: stuckReservations } = useMaintenanceStuckReservations();
  const stuckCount = stuckReservations?.length ?? 0;
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <AuthGuard requireAdmin>
      <div className="min-h-screen flex flex-col">
        <header className="border-b bg-background px-4 md:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={<Button variant="ghost" size="icon-sm" className="md:hidden" />}
              >
                <MenuIcon className="h-5 w-5" />
                <span className="sr-only">Menu</span>
              </SheetTrigger>
              <SheetContent side="left">
                <div className="p-4 flex flex-col gap-1">
                  <SheetTitle className="mb-3">Navigation</SheetTitle>
                  <AdminNavLinks
                    pathname={pathname}
                    stuckCount={stuckCount}
                    onClick={() => setMobileOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>
            <Link href="/admin" className="font-semibold text-lg tracking-tight">
              Monkey Garage
            </Link>
            <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">
                {initials(user?.firstName, user?.lastName)}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm hidden sm:block">
              {user?.firstName} {user?.lastName}
            </span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              Déconnexion
            </Button>
          </div>
        </header>

        <div className="flex flex-1">
          <nav className="w-52 shrink-0 border-r bg-muted/30 p-4 hidden md:flex flex-col gap-1">
            <AdminNavLinks pathname={pathname} stuckCount={stuckCount} />
          </nav>

          <main className="flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
