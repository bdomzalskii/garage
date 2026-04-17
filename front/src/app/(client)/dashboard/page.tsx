"use client";

import Link from "next/link";
import { useAuthStore } from "@/stores/auth";
import { useMyReservations, useMySubscription } from "@/hooks/useMe";
import { usePricing } from "@/hooks/usePricing";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_VARIANTS } from "@/lib/reservationStatus";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data: reservations } = useMyReservations();
  const { data: subscription } = useMySubscription();
  const { data: pricing } = usePricing();

  const upcoming = reservations
    ?.filter((r) => r.status === "confirmed" && new Date(r.startDatetime) > new Date())
    .sort((a, b) => new Date(a.startDatetime).getTime() - new Date(b.startDatetime).getTime())[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          Bonjour, {user?.firstName} 👋
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Bienvenue dans votre espace client.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Prochaine réservation */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Prochaine réservation</CardTitle>
          </CardHeader>
          <CardContent>
            {upcoming ? (
              <div className="space-y-1">
                <p className="font-medium">{upcoming.bridge.name}</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(upcoming.startDatetime).toLocaleDateString("fr-FR", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {new Date(upcoming.startDatetime).toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  →{" "}
                  {new Date(upcoming.endDatetime).toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <Badge
                  variant={RESERVATION_STATUS_VARIANTS[upcoming.status]}
                  className="mt-2"
                >
                  {RESERVATION_STATUS_LABELS[upcoming.status]}
                </Badge>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Aucune réservation à venir.
                </p>
                <Link href="/reservation" className={buttonVariants({ size: "sm" })}>
                  Réserver un pont
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Abonnement */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Abonnement</CardTitle>
          </CardHeader>
          <CardContent>
            {subscription?.subscribed ? (
              <div className="space-y-1">
                <Badge variant="default">Actif</Badge>
                <p className="text-sm text-muted-foreground mt-2">
                  Valable jusqu&apos;au{" "}
                  {new Date(subscription.expiresAt!).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
                <p className="text-sm font-medium">Tarif : {pricing?.hourlyRateSubscriber ?? "–"} €/h</p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Pas d&apos;abonnement actif. Tarif : {pricing?.hourlyRateNormal ?? "–"} €/h.
                </p>
                <Link href="/dashboard/subscription" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Souscrire — {pricing?.subscriptionPrice ?? "–"} €/an
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
