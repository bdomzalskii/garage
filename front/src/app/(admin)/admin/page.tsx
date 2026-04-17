"use client";

import Link from "next/link";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_VARIANTS } from "@/lib/reservationStatus";

export default function AdminDashboardPage() {
  const { data, isLoading } = useAdminDashboard();

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">CA du mois</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {(data?.monthlyRevenue ?? 0).toLocaleString("fr-FR", {
                style: "currency",
                currency: "EUR",
              })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">Taux d&apos;occupation</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {data?.occupancyRate ?? 0}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">Réservations à venir</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {data?.upcomingReservations.length ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">Nouveaux clients</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {data?.newUsersThisMonth ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue by bridge + Reservations by day */}
      <div className="grid gap-4 sm:grid-cols-2">
        {data?.revenueByBridge && data.revenueByBridge.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">CA par pont</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.revenueByBridge.map((b) => (
                  <div key={b.bridgeId} className="flex items-center justify-between text-sm">
                    <span>{b.bridgeName} <span className="text-muted-foreground">({b.count})</span></span>
                    <span className="font-medium">{b.revenue.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {data?.reservationsByDay && data.reservationsByDay.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Réservations par jour</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.reservationsByDay.map((d) => (
                  <div key={d.dayOfWeek} className="flex items-center justify-between text-sm">
                    <span>{d.day}</span>
                    <span className="font-medium">{d.count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Top clients */}
      {data?.topClients && data.topClients.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top clients du mois</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.topClients.map((c) => (
                <div key={c.userId} className="flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{c.name}</span>
                    <span className="text-muted-foreground ml-2">{c.reservations} résa.</span>
                  </div>
                  <span className="font-medium">{c.revenue.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="text-lg font-medium mb-3">Prochaines réservations</h2>
        {!data?.upcomingReservations.length ? (
          <p className="text-sm text-muted-foreground">Aucune réservation à venir.</p>
        ) : (
          <div className="rounded-lg border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Client</th>
                  <th className="text-left px-4 py-2 font-medium">Pont</th>
                  <th className="text-left px-4 py-2 font-medium">Date</th>
                  <th className="text-left px-4 py-2 font-medium">Créneau</th>
                  <th className="text-left px-4 py-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.upcomingReservations.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2">
                      <Link href={`/admin/reservations`} className="hover:underline">
                        {r.user ? `${r.user.firstName} ${r.user.lastName}` : `#${r.id}`}
                      </Link>
                    </td>
                    <td className="px-4 py-2">{r.bridge.name}</td>
                    <td className="px-4 py-2">
                      {new Date(r.startDatetime).toLocaleDateString("fr-FR", {
                        day: "numeric",
                        month: "short",
                      })}
                    </td>
                    <td className="px-4 py-2">
                      {new Date(r.startDatetime).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      →{" "}
                      {new Date(r.endDatetime).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-2">
                      <Badge variant={RESERVATION_STATUS_VARIANTS[r.status]}>
                        {RESERVATION_STATUS_LABELS[r.status]}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
