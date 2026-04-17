"use client";

import { useState, useMemo, Fragment } from "react";
import { useAdminReservationsByRange } from "@/hooks/useAdminReservations";
import { useAdminBridges } from "@/hooks/useAdminBridges";
import { RESERVATION_STATUS_LABELS } from "@/lib/reservationStatus";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Reservation, ReservationStatus } from "@/types/api";

const HOUR_HEIGHT = 60; // px per hour
const START_HOUR = 7;
const END_HOUR = 20;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

const STATUS_COLORS: Record<ReservationStatus, string> = {
  pending_payment: "bg-yellow-200 border-yellow-400 text-yellow-900",
  confirmed: "bg-blue-200 border-blue-400 text-blue-900",
  completed: "bg-green-200 border-green-400 text-green-900",
  cancelled: "bg-red-200 border-red-400 text-red-900",
};

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(d: Date, n: number): Date {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
}

function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

function timeToMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

function minutesToLabel(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function ReservationBlock({ reservation }: { reservation: Reservation }) {
  const startMin = Math.max(timeToMinutes(reservation.startDatetime), START_HOUR * 60);
  const endMin = Math.min(timeToMinutes(reservation.endDatetime), END_HOUR * 60);
  const top = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
  const height = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT, 18);

  return (
    <div
      className={cn(
        "absolute inset-x-0.5 rounded border text-[10px] leading-tight px-1 py-0.5 overflow-hidden cursor-default",
        STATUS_COLORS[reservation.status],
      )}
      style={{ top, height }}
      title={`${reservation.user?.firstName} ${reservation.user?.lastName} — ${RESERVATION_STATUS_LABELS[reservation.status]}`}
    >
      <div className="font-medium truncate">
        {reservation.user?.firstName} {reservation.user?.lastName?.[0]}.
      </div>
      {height > 30 && (
        <div className="truncate">
          {minutesToLabel(timeToMinutes(reservation.startDatetime))}–{minutesToLabel(timeToMinutes(reservation.endDatetime))}
        </div>
      )}
    </div>
  );
}

export default function AdminCalendarPage() {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const weekEnd = addDays(weekStart, 6);

  const from = formatDate(weekStart);
  const to = formatDate(weekEnd);

  const { data: reservations, isLoading } = useAdminReservationsByRange(from, to);
  const { data: bridges } = useAdminBridges();

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const reservationsByDayBridge = useMemo(() => {
    const map: Record<string, Record<number, Reservation[]>> = {};
    for (const r of reservations ?? []) {
      const day = r.startDatetime.slice(0, 10);
      map[day] ??= {};
      map[day][r.bridge.id] ??= [];
      map[day][r.bridge.id].push(r);
    }
    return map;
  }, [reservations]);

  const isToday = (d: Date) => formatDate(d) === formatDate(new Date());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Calendrier</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setWeekStart(addDays(weekStart, -7))}>
            ← Semaine préc.
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(getMonday(new Date()))}>
            Aujourd&apos;hui
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(addDays(weekStart, 7))}>
            Semaine suiv. →
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs">
        {Object.entries(STATUS_COLORS).map(([status, cls]) => (
          <Badge key={status} variant="outline" className={cn("border", cls)}>
            {RESERVATION_STATUS_LABELS[status as ReservationStatus]}
          </Badge>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="overflow-x-auto border rounded-lg">
          <div className="grid" style={{ gridTemplateColumns: `60px repeat(${days.length}, minmax(140px, 1fr))` }}>
            {/* Header row */}
            <div className="sticky left-0 z-10 bg-muted border-b border-r p-2" />
            {days.map((d) => (
              <div
                key={formatDate(d)}
                className={cn(
                  "border-b border-r p-2 text-center text-sm font-medium",
                  isToday(d) ? "bg-primary/10" : "bg-muted",
                )}
              >
                {formatShortDate(d)}
              </div>
            ))}

            {/* Body: one row per bridge */}
            {(bridges ?? []).map((bridge) => (
              <Fragment key={bridge.id}>
                {/* Bridge label spanning a sub-row */}
                <div
                  className="sticky left-0 z-10 bg-background border-b border-r flex items-start justify-center pt-2"
                  style={{ height: (END_HOUR - START_HOUR) * HOUR_HEIGHT }}
                >
                  <span className="text-xs font-medium [writing-mode:vertical-lr] rotate-180">
                    {bridge.name}
                  </span>
                </div>

                {days.map((d) => {
                  const dayStr = formatDate(d);
                  const dayReservations = reservationsByDayBridge[dayStr]?.[bridge.id] ?? [];

                  return (
                    <div
                      key={`${bridge.id}-${dayStr}`}
                      className={cn("relative border-b border-r", isToday(d) && "bg-primary/5")}
                      style={{ height: (END_HOUR - START_HOUR) * HOUR_HEIGHT }}
                    >
                      {/* Hour gridlines */}
                      {HOURS.map((h) => (
                        <div
                          key={h}
                          className="absolute inset-x-0 border-t border-dashed border-muted-foreground/15"
                          style={{ top: (h - START_HOUR) * HOUR_HEIGHT }}
                        >
                          {bridge.id === bridges![0].id && (
                            <span className="absolute -left-[60px] -top-2 w-[56px] text-right text-[10px] text-muted-foreground pr-1">
                              {String(h).padStart(2, "0")}:00
                            </span>
                          )}
                        </div>
                      ))}

                      {/* Reservation blocks */}
                      {dayReservations.map((r) => (
                        <ReservationBlock key={r.id} reservation={r} />
                      ))}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
