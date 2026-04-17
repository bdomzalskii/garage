"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord" },
  { href: "/dashboard/reservations", label: "Mes réservations" },
  { href: "/dashboard/vehicles", label: "Mes véhicules" },
  { href: "/dashboard/payments", label: "Paiements" },
  { href: "/dashboard/payment-methods", label: "Moyens de paiement" },
  { href: "/dashboard/gift-cards", label: "Cartes cadeaux" },
  { href: "/dashboard/subscription", label: "Abonnement" },
  { href: "/dashboard/profile", label: "Mon profil" },
];

export default function DashboardNav({ onClick }: { onClick?: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {NAV.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          onClick={onClick}
          className={cn(
            "rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
            pathname === href
              ? "bg-accent text-accent-foreground font-medium"
              : "text-muted-foreground"
          )}
        >
          {label}
        </Link>
      ))}
      <Separator className="my-2" />
      <Link
        href="/reservation"
        onClick={onClick}
        className="rounded-md px-3 py-2 text-sm font-medium bg-primary text-primary-foreground text-center hover:bg-primary/90 transition-colors"
      >
        Réserver un pont
      </Link>
    </>
  );
}
