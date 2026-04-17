"use client";

import Link from "next/link";
import { useMyReservations } from "@/hooks/useMe";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  RESERVATION_STATUS_LABELS,
  RESERVATION_STATUS_VARIANTS,
} from "@/lib/reservationStatus";
import type { Reservation } from "@/types/api";

const MS_24H = 24 * 60 * 60 * 1000;

function canModify(r: Reservation): boolean {
  return (
    r.status === "confirmed" &&
    new Date(r.startDatetime).getTime() - Date.now() > MS_24H
  );
}

function ReservationCard({ r }: { r: Reservation }) {
  return (
    <Card>
      <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-medium">{r.bridge.name}</span>
            <Badge variant={RESERVATION_STATUS_VARIANTS[r.status]}>
              {RESERVATION_STATUS_LABELS[r.status]}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {new Date(r.startDatetime).toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <p className="text-sm text-muted-foreground">
            {new Date(r.startDatetime).toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            →{" "}
            {new Date(r.endDatetime).toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          {(r.interventions?.length ?? 0) > 0 && (
            <p className="text-xs text-muted-foreground">
              {r.interventions?.map((i) => i.name).join(", ")}
            </p>
          )}
          {r.vehicle && (
            <p className="text-xs text-muted-foreground">
              {r.vehicle.brand} {r.vehicle.model}
              {r.vehicle.licensePlate ? ` — ${r.vehicle.licensePlate.toUpperCase()}` : ""}
            </p>
          )}
        </div>
        <div className="text-right shrink-0 space-y-2">
          <p className="font-semibold">
            {r.totalPrice.toLocaleString("fr-FR", {
              style: "currency",
              currency: "EUR",
            })}
          </p>
          {canModify(r) && (
            <Link
              href={`/dashboard/reservations/${r.id}/modify`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Modifier
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ReservationsPage() {
  const { data: reservations, isLoading } = useMyReservations();

  const now = new Date();
  const upcoming = reservations?.filter(
    (r) => new Date(r.endDatetime) >= now && r.status !== "cancelled"
  ) ?? [];
  const past = reservations?.filter(
    (r) => new Date(r.endDatetime) < now || r.status === "cancelled"
  ) ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Mes réservations</h1>

      {isLoading && (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      )}

      {!isLoading && !reservations?.length && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Vous n&apos;avez pas encore de réservation.
          </p>
          <Link href="/reservation" className={buttonVariants()}>
            Réserver un pont
          </Link>
        </div>
      )}

      {!isLoading && !!reservations?.length && (
        <Tabs defaultValue="upcoming">
          <TabsList>
            <TabsTrigger value="upcoming">
              À venir{upcoming.length > 0 && ` (${upcoming.length})`}
            </TabsTrigger>
            <TabsTrigger value="past">
              Passées{past.length > 0 && ` (${past.length})`}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="mt-4 space-y-3">
            {upcoming.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Aucune réservation à venir.
                </p>
                <Link href="/reservation" className={buttonVariants()}>
                  Réserver un pont
                </Link>
              </div>
            ) : (
              upcoming.map((r) => <ReservationCard key={r.id} r={r} />)
            )}
          </TabsContent>

          <TabsContent value="past" className="mt-4 space-y-3">
            {past.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune réservation passée.
              </p>
            ) : (
              past.map((r) => <ReservationCard key={r.id} r={r} />)
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
