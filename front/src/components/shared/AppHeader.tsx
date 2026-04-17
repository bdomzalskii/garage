"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MenuIcon } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTrigger, SheetContent, SheetTitle } from "@/components/ui/sheet";
import DashboardNav from "./DashboardNav";

function initials(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase();
}

export default function AppHeader({
  children,
  logoHref = "/",
}: {
  children?: React.ReactNode;
  logoHref?: string;
}) {
  const router = useRouter();
  const { user, isAuthenticated, logout, _hasHydrated } = useAuthStore();
  const authed = _hasHydrated && isAuthenticated();
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <header className="border-b bg-background px-4 md:px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {authed && (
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
                <DashboardNav onClick={() => setMobileOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
        )}
        {children}
        <Link href={logoHref} className="font-semibold text-lg tracking-tight">
          Monkey Garage
        </Link>
      </div>
      {authed ? (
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
      ) : (
        <nav className="flex items-center gap-4 text-sm text-muted-foreground">
          <Link href="/gift-cards" className="hover:text-foreground transition-colors">
            Cartes cadeaux
          </Link>
          <Link href="/login" className="hover:text-foreground transition-colors">
            Connexion
          </Link>
          <Link
            href="/register"
            className="bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 transition-colors text-sm font-medium"
          >
            S&apos;inscrire
          </Link>
        </nav>
      )}
    </header>
  );
}
