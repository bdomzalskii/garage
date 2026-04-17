"use client";

import { useState } from "react";
import { format, addDays, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminBridges } from "@/hooks/useAdminBridges";
import { useAdminSchedule } from "@/hooks/useAdminSchedule";
import { useAdminReservationsByDate } from "@/hooks/useAdminReservations";
import type { Reservation } from "@/types/api";
import { timeToMinutes } from "@/lib/timeUtils";
import { cn } from "@/lib/utils";

interface Props {
  onSelectReservation?: (r: Reservation) => void;
}

const BRIDGE_TYPE_LABEL: Record<string, string> = {
  "2_columns": "2 col.",
  "4_columns": "4 col.",
};

export default function AdminReservationTimeline({ onSelectReservation }: Props) {
  const [date, setDate] = useState(new Date());
  const dateStr = format(date, "yyyy-MM-dd");

  const { data: bridges, isLoading: bridgesLoading } = useAdminBridges();
  const { data: schedules, isLoading: schedulesLoading } = useAdminSchedule();
  const { data: reservations, isLoading: reservationsLoading } = useAdminReservationsByDate(dateStr);

  if (bridgesLoading || schedulesLoading || reservationsLoading) {
    return <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">Chargement du planning…</div>;
  }

  if (!bridges || !schedules) return null;
  
  // Find schedule for this day
  const jsDay = date.getDay();
  const apiDay = jsDay === 0 ? 6 : jsDay - 1;
  const daySchedule = schedules.find((s) => s.dayOfWeek === apiDay);

  const isOpen = daySchedule?.isOpen;
  const openTime = daySchedule?.openTime || "08:00";
  const closeTime = daySchedule?.closeTime || "20:00";
  const breakStart = daySchedule?.breakStartTime ?? null;
  const breakEnd = daySchedule?.breakEndTime ?? null;

  const openMin = timeToMinutes(openTime);
  const closeMin = timeToMinutes(closeTime);
  const totalMin = closeMin - openMin;

  // Ticks
  const ticks: string[] = [];
  for (let m = Math.ceil(openMin / 60) * 60; m <= closeMin; m += 60) {
    const hh = Math.floor(m / 60).toString().padStart(2, "0");
    const mm = (m % 60).toString().padStart(2, "0");
    ticks.push(`${hh}:${mm}`);
  }

  function pct(timeMin: number) {
    if (totalMin === 0) return 0;
    const clamped = Math.max(openMin, Math.min(closeMin, timeMin));
    return ((clamped - openMin) / totalMin) * 100;
  }

  function getClientName(r: Reservation) {
    if (r.user) return `${r.user.firstName} ${r.user.lastName}`;
    return "Client inconnu";
  }

  return (
    <div className="space-y-4 bg-card rounded-lg border p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setDate(subDays(date, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="w-48 text-center font-medium capitalize">
            {format(date, "EEEE d MMMM yyyy", { locale: fr })}
          </div>
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        {!isOpen && (
          <span className="text-sm text-destructive font-medium bg-destructive/10 px-3 py-1 rounded-md">Fermé ce jour</span>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[700px] pt-4">
          {/* Header */}
          <div className="flex">
            <div className="w-32 shrink-0" />
            <div className="relative flex-1 h-6">
              {ticks.map((tick) => {
                const min = timeToMinutes(tick);
                return (
                  <span
                    key={tick}
                    className="absolute text-xs font-medium text-muted-foreground -translate-x-1/2"
                    style={{ left: `${pct(min)}%` }}
                  >
                    {tick}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Grid */}
          <div className="space-y-3">
            {bridges.map((bridge) => {
              const bridgeReservations = (reservations ?? []).filter((r) => r.bridge.id === bridge.id);

              return (
                <div key={bridge.id} className="flex items-stretch gap-3">
                  <div className="w-32 shrink-0 flex flex-col justify-center text-right border-r pr-3 py-2">
                    <span className="font-medium text-sm">{bridge.name}</span>
                    <span className="text-[11px] text-muted-foreground">{BRIDGE_TYPE_LABEL[bridge.type] || bridge.type}</span>
                  </div>

                  <div className="relative flex-1 bg-muted/30 rounded-md border overflow-hidden h-16">
                    {/* Vert lines */}
                    {ticks.map((tick) => {
                      const min = timeToMinutes(tick);
                      return (
                        <div
                          key={tick}
                          className="absolute inset-y-0 w-px bg-border/50"
                          style={{ left: `${pct(min)}%` }}
                        />
                      );
                    })}

                    {/* Break period */}
                    {!bridge.isMaintenance && breakStart && breakEnd && (
                      <div
                        className="absolute inset-y-0 bg-muted/70 border-x border-border/40 z-10"
                        style={{
                          left: `${pct(timeToMinutes(breakStart))}%`,
                          width: `${pct(timeToMinutes(breakEnd)) - pct(timeToMinutes(breakStart))}%`,
                        }}
                      >
                        <span className="absolute inset-0 flex items-center justify-center text-[9px] text-muted-foreground font-medium">
                          Pause
                        </span>
                      </div>
                    )}

                    {bridge.isMaintenance && (
                      <div className="absolute inset-0 flex items-center justify-center bg-muted/50 z-10">
                        <span className="text-xs font-medium text-muted-foreground">En maintenance</span>
                      </div>
                    )}

                    {/* Reservations blocks */}
                    {!bridge.isMaintenance && bridgeReservations.map((r) => {
                      const rStartObj = new Date(r.startDatetime);
                      const rEndObj = new Date(r.endDatetime);
                      const startMin = rStartObj.getHours() * 60 + rStartObj.getMinutes();
                      const endMin = rEndObj.getHours() * 60 + rEndObj.getMinutes();
                      
                      const left = pct(startMin);
                      const right = pct(endMin);
                      const width = right - left;

                      return (
                        <div
                          key={r.id}
                          onClick={() => onSelectReservation?.(r)}
                          className={cn(
                            "absolute inset-y-1.5 rounded-md shadow-sm border p-1.5 overflow-hidden text-xs flex flex-col justify-center leading-tight cursor-pointer transition-colors z-20",
                            r.status === "cancelled" 
                              ? "bg-destructive/10 border-destructive/20 text-destructive hover:bg-destructive/20"
                              : r.status === "completed" 
                                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 hover:bg-emerald-500/20"
                                : r.status === "pending_payment"
                                  ? "bg-amber-500/10 border-amber-500/20 text-amber-700 hover:bg-amber-500/20"
                                  : "bg-primary border-primary text-primary-foreground hover:brightness-110"
                          )}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`${getClientName(r)} - ${format(rStartObj, "HH:mm")} à ${format(rEndObj, "HH:mm")}`}
                        >
                          <span className="font-semibold truncate">{getClientName(r)}</span>
                          <span className="truncate opacity-90 text-[10px] mt-0.5">
                            {format(rStartObj, "HH:mm")} → {format(rEndObj, "HH:mm")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
