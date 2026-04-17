"use client";

import { useState, useEffect } from "react";
import { useBookingStore } from "@/stores/booking";
import {
  timeToMinutes,
  minutesToTime,
  timeToPercent,
  snapToFloor15,
  formatDuration,
  nowMinutes,
  isToday,
} from "@/lib/timeUtils";
import type { BridgeAvailability, DayAvailability, Reservation } from "@/types/api";
import { cn } from "@/lib/utils";

interface Props {
  availability: DayAvailability | null;
  isLoading: boolean;
  userReservations?: Reservation[];
}

const BRIDGE_TYPE_LABEL: Record<string, string> = {
  "2_columns": "2 col.",
  "4_columns": "4 col.",
};

interface HoverState {
  bridgeId: number;
  startMin: number;
  fits: boolean;
}

type ViewMode = "timeline" | "list";

export default function BridgeTimeline({ availability, isLoading, userReservations }: Props) {
  const { selectedBridgeId, startTime, durationMinutes, setSlot, setDurationMinutes } = useBookingStore();
  const [hover, setHover] = useState<HoverState | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("timeline");

  // Clamp durationMinutes to the available space in the selected free slot
  useEffect(() => {
    if (!availability || !selectedBridgeId || !startTime) return;
    const bridge = availability.bridges.find((b) => b.id === selectedBridgeId);
    if (!bridge) return;
    const startMin = timeToMinutes(startTime);
    const slot = bridge.freeSlots.find(
      (s) => startMin >= timeToMinutes(s.start) && startMin < timeToMinutes(s.end)
    );
    if (!slot) return;
    const maxAvailable = Math.floor((timeToMinutes(slot.end) - startMin) / 15) * 15;
    if (durationMinutes > maxAvailable) {
      setDurationMinutes(maxAvailable);
    }
  }, [durationMinutes, selectedBridgeId, startTime, availability, setDurationMinutes]);

  if (!availability) {
    return (
      <div className="flex items-center justify-center h-48 rounded-lg border border-dashed text-muted-foreground text-sm">
        Sélectionnez une date pour voir les disponibilités
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
        Chargement…
      </div>
    );
  }

  if (!availability.isOpen || !availability.openingHours) {
    return (
      <div className="flex items-center justify-center h-48 rounded-lg border border-dashed text-muted-foreground text-sm">
        Le garage est fermé ce jour.
      </div>
    );
  }

  const { open, close } = availability.openingHours;
  const openMin = timeToMinutes(open);
  const closeMin = timeToMinutes(close);
  const totalMin = closeMin - openMin;

  // Gaps between consecutive windows = break periods
  const breaks = (availability.windows ?? [])
    .slice(0, -1)
    .map((w, i) => ({ start: w.close, end: availability.windows![i + 1].open }));

  // Generate hour ticks
  const ticks: string[] = [];
  for (
    let m = Math.ceil(openMin / 60) * 60;
    m <= closeMin;
    m += 60
  ) {
    ticks.push(minutesToTime(m));
  }

  const todayCutoff = isToday(availability.date) ? nowMinutes() : 0;

  function calcHover(
    e: React.MouseEvent<HTMLDivElement>,
    bridge: BridgeAvailability
  ): HoverState | null {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const clickMin = openMin + ratio * totalMin;
    const snappedMin = snapToFloor15(clickMin);

    if (snappedMin < todayCutoff) return null;

    const freeSlot = bridge.freeSlots.find(
      (s) =>
        snappedMin >= timeToMinutes(s.start) &&
        snappedMin < timeToMinutes(s.end)
    );

    if (!freeSlot) return null;

    const available = timeToMinutes(freeSlot.end) - snappedMin;
    const fits = available >= durationMinutes;

    return { bridgeId: bridge.id, startMin: snappedMin, fits };
  }

  function handleClick(
    e: React.MouseEvent<HTMLDivElement>,
    bridge: BridgeAvailability
  ) {
    if (bridge.isMaintenance) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const clickMin = openMin + ratio * totalMin;
    const snappedMin = snapToFloor15(clickMin);

    if (snappedMin < todayCutoff) return;

    const freeSlot = bridge.freeSlots.find(
      (s) =>
        snappedMin >= timeToMinutes(s.start) &&
        snappedMin < timeToMinutes(s.end)
    );

    if (!freeSlot) return;

    const available = timeToMinutes(freeSlot.end) - snappedMin;
    const clamped = Math.floor(Math.min(durationMinutes, available) / 15) * 15;
    if (clamped < 30) return;

    setSlot(bridge.id, minutesToTime(snappedMin), clamped);
    setHover(null);
  }

  function pct(time: string) {
    return timeToPercent(time, open, close);
  }

  function widthPct(minutes: number) {
    return (minutes / totalMin) * 100;
  }

  function isUserSlot(bridgeId: number, slotStart: string, slotEnd: string): boolean {
    if (!userReservations || !availability) return false;
    return userReservations.some(
      (r) =>
        r.bridge.id === bridgeId &&
        r.startDatetime.startsWith(availability.date) &&
        new Date(r.startDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) === slotStart &&
        new Date(r.endDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) === slotEnd &&
        (r.status === "confirmed" || r.status === "pending_payment")
    );
  }

  return (
    <div className="space-y-1">
      {/* Header + view toggle */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium">
          Disponibilités du{" "}
          {new Date(availability.date + "T12:00:00").toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
          {" "}· ouvert {open} → {close}
        </p>
        <div className="flex items-center gap-1 rounded-md border p-0.5">
          <button
            onClick={() => setViewMode("timeline")}
            className={cn(
              "px-2 py-1 rounded text-xs font-medium transition-colors",
              viewMode === "timeline"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            Timeline
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={cn(
              "px-2 py-1 rounded text-xs font-medium transition-colors",
              viewMode === "list"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            Liste
          </button>
        </div>
      </div>

      {viewMode === "timeline" ? (
        <div className="min-w-[560px] overflow-x-auto">
          {/* Hour ticks header */}
          <div className="flex">
            <div className="w-28 shrink-0" />
            <div className="relative flex-1 h-5 mb-1">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute text-[10px] text-muted-foreground -translate-x-1/2"
                  style={{ left: `${pct(tick)}%` }}
                >
                  {tick}
                </span>
              ))}
            </div>
          </div>

          {/* Bridge rows */}
          <div className="space-y-1.5">
            {availability.bridges.map((bridge) => {
              const isSelected = selectedBridgeId === bridge.id;
              const showHover =
                hover?.bridgeId === bridge.id && !bridge.isMaintenance;

              return (
                <div key={bridge.id} className="flex items-center gap-2">
                  <div className="w-28 shrink-0 text-right pr-2">
                    <p className="text-sm font-medium leading-tight">{bridge.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {BRIDGE_TYPE_LABEL[bridge.type]}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "relative flex-1 h-12 rounded-md border overflow-hidden",
                      bridge.isMaintenance
                        ? "bg-muted/60 cursor-not-allowed"
                        : "bg-muted/20 cursor-pointer",
                      isSelected && "border-primary/60"
                    )}
                    onClick={(e) => handleClick(e, bridge)}
                    onMouseMove={(e) => {
                      if (bridge.isMaintenance) return;
                      setHover(calcHover(e, bridge));
                    }}
                    onMouseLeave={() => setHover(null)}
                  >
                    {ticks.map((tick) => (
                      <div
                        key={tick}
                        className="absolute inset-y-0 w-px bg-border/50"
                        style={{ left: `${pct(tick)}%` }}
                      />
                    ))}

                    {bridge.isMaintenance && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs text-muted-foreground font-medium">
                          En maintenance
                        </span>
                      </div>
                    )}

                    {!bridge.isMaintenance && breaks.map((b, i) => (
                      <div
                        key={`break-${i}`}
                        className="absolute inset-y-0 bg-muted/70 border-x border-border/40"
                        style={{
                          left: `${pct(b.start)}%`,
                          width: `${widthPct(timeToMinutes(b.end) - timeToMinutes(b.start))}%`,
                        }}
                      >
                        <span className="absolute inset-0 flex items-center justify-center text-[9px] text-muted-foreground font-medium">
                          Pause
                        </span>
                      </div>
                    ))}

                    {bridge.reservedSlots.map((slot, i) => {
                      const mine = isUserSlot(bridge.id, slot.start, slot.end);
                      const slotWidthPct = widthPct(timeToMinutes(slot.end) - timeToMinutes(slot.start));
                      const label = `${slot.start} → ${slot.end}`;
                      return (
                        <div
                          key={i}
                          className={cn(
                            "absolute inset-y-0 border-x overflow-hidden",
                            mine
                              ? "bg-amber-400/35 border-amber-500/40"
                              : "bg-muted-foreground/25 border-muted-foreground/20"
                          )}
                          style={{
                            left: `${pct(slot.start)}%`,
                            width: `${slotWidthPct}%`,
                          }}
                        >
                          <span className={cn(
                            "absolute inset-0 flex items-center justify-center text-[9px] font-medium px-1 whitespace-nowrap",
                            mine ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"
                          )}>
                            {label}
                          </span>
                        </div>
                      );
                    })}

                    {showHover && hover && (
                      <div
                        className={cn(
                          "absolute inset-y-1 rounded border border-dashed pointer-events-none transition-none",
                          hover.fits
                            ? "bg-primary/15 border-primary/40"
                            : "bg-destructive/10 border-destructive/30"
                        )}
                        style={{
                          left: `${((hover.startMin - openMin) / totalMin) * 100}%`,
                          width: `${widthPct(durationMinutes)}%`,
                        }}
                      />
                    )}

                    {isSelected && startTime && (
                      <div
                        className="absolute inset-y-1 bg-primary/80 border-2 border-primary rounded flex items-center justify-center pointer-events-none"
                        style={{
                          left: `${pct(startTime)}%`,
                          width: `${widthPct(durationMinutes)}%`,
                        }}
                      >
                        <span className="text-[11px] text-primary-foreground font-semibold whitespace-nowrap px-1">
                          {startTime} → {minutesToTime(timeToMinutes(startTime) + durationMinutes)}
                          {" "}({formatDuration(durationMinutes)})
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 mt-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-muted-foreground/25 inline-block" />
              Réservé
            </span>
            {userReservations && userReservations.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-400/35 border border-amber-500/40 inline-block" />
                Ma réservation
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-primary/80 inline-block" />
              Votre créneau
            </span>
            {breaks.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-muted/70 border border-border/40 inline-block" />
                Pause
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-muted/20 border border-border inline-block" />
              Disponible
            </span>
          </div>
        </div>
      ) : (
        /* List view — slot chips grouped by bridge */
        <div className="space-y-3">
          {availability.bridges.map((bridge) => {
            if (bridge.isMaintenance) {
              return (
                <div key={bridge.id} className="rounded-md border p-3 opacity-50">
                  <p className="text-sm font-medium">{bridge.name}</p>
                  <p className="text-xs text-muted-foreground">En maintenance</p>
                </div>
              );
            }

            const slots: string[] = [];
            for (const fs of bridge.freeSlots) {
              const sMin = timeToMinutes(fs.start);
              const eMin = timeToMinutes(fs.end);
              for (let m = sMin; m + durationMinutes <= eMin; m += 15) {
                if (m >= todayCutoff) slots.push(minutesToTime(m));
              }
            }

            return (
              <div key={bridge.id} className="rounded-md border p-3 space-y-2">
                <div>
                  <p className="text-sm font-medium">
                    {bridge.name}
                    <span className="text-muted-foreground font-normal ml-1.5 text-xs">
                      {BRIDGE_TYPE_LABEL[bridge.type]}
                    </span>
                  </p>
                </div>
                {slots.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aucun créneau disponible pour cette durée</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {slots.map((time) => {
                      const end = minutesToTime(timeToMinutes(time) + durationMinutes);
                      const active = selectedBridgeId === bridge.id && startTime === time;
                      return (
                        <button
                          key={time}
                          onClick={() => setSlot(bridge.id, time, durationMinutes)}
                          className={cn(
                            "px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors",
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background hover:bg-muted border-border text-muted-foreground"
                          )}
                        >
                          {time} → {end}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
