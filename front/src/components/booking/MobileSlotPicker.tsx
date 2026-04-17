"use client";

import { useState } from "react";
import { useBookingStore } from "@/stores/booking";
import {
  timeToMinutes,
  minutesToTime,
  formatDuration,
  nowMinutes,
  isToday,
} from "@/lib/timeUtils";
import type { DayAvailability, BridgeAvailability, Reservation } from "@/types/api";
import { cn } from "@/lib/utils";

const BRIDGE_TYPE_LABEL: Record<string, string> = {
  "2_columns": "2 colonnes",
  "4_columns": "4 colonnes",
};

interface Props {
  availability: DayAvailability | null;
  isLoading: boolean;
  userReservations?: Reservation[];
}

export default function MobileSlotPicker({ availability, isLoading, userReservations }: Props) {
  const { selectedBridgeId, startTime, durationMinutes, setSlot } = useBookingStore();
  const [expandedBridgeId, setExpandedBridgeId] = useState<number | null>(null);

  if (!availability) {
    return (
      <div className="flex items-center justify-center h-32 rounded-lg border border-dashed text-muted-foreground text-sm">
        Sélectionnez une date pour voir les disponibilités
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
        Chargement...
      </div>
    );
  }

  if (!availability.isOpen || !availability.openingHours) {
    return (
      <div className="flex items-center justify-center h-32 rounded-lg border border-dashed text-muted-foreground text-sm">
        Le garage est ferme ce jour.
      </div>
    );
  }

  function generateStartTimes(bridge: BridgeAvailability): string[] {
    const times: string[] = [];
    const cutoff = isToday(availability!.date) ? nowMinutes() : 0;
    for (const slot of bridge.freeSlots) {
      const startMin = timeToMinutes(slot.start);
      const endMin = timeToMinutes(slot.end);
      for (let m = startMin; m + durationMinutes <= endMin; m += 15) {
        if (m >= cutoff) times.push(minutesToTime(m));
      }
    }
    return times;
  }

  function hasUserReservation(bridgeId: number): boolean {
    if (!userReservations || !availability) return false;
    return userReservations.some(
      (r) =>
        r.bridge.id === bridgeId &&
        r.startDatetime.startsWith(availability!.date) &&
        (r.status === "confirmed" || r.status === "pending_payment")
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">
        {new Date(availability.date + "T12:00:00").toLocaleDateString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })}
        {" "}&middot; {availability.openingHours.open} &rarr; {availability.openingHours.close}
      </p>

      {availability.bridges.map((bridge) => {
        const isSelected = selectedBridgeId === bridge.id;
        const isExpanded = expandedBridgeId === bridge.id;
        const startTimes = generateStartTimes(bridge);
        const hasMine = hasUserReservation(bridge.id);
        const maxDuration = bridge.maxContiguousDurationMinutes;

        return (
          <div
            key={bridge.id}
            className={cn(
              "rounded-lg border transition-colors",
              bridge.isMaintenance && "opacity-50",
              isSelected && "border-primary bg-primary/5"
            )}
          >
            {/* Bridge header */}
            <button
              className="w-full flex items-center justify-between p-3 text-left"
              disabled={bridge.isMaintenance}
              onClick={() =>
                setExpandedBridgeId(isExpanded ? null : bridge.id)
              }
            >
              <div>
                <p className="text-sm font-medium">
                  {bridge.name}
                  {hasMine && (
                    <span className="ml-2 text-xs text-amber-600 dark:text-amber-400">
                      (reservation en cours)
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {BRIDGE_TYPE_LABEL[bridge.type]}
                  {bridge.isMaintenance
                    ? " · En maintenance"
                    : startTimes.length > 0
                      ? ` · ${startTimes.length} creneaux disponibles`
                      : " · Aucun creneau disponible"}
                </p>
              </div>
              {!bridge.isMaintenance && startTimes.length > 0 && (
                <svg
                  className={cn(
                    "w-4 h-4 text-muted-foreground transition-transform shrink-0",
                    isExpanded && "rotate-180"
                  )}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              )}
            </button>

            {/* Expanded: slot selection */}
            {isExpanded && !bridge.isMaintenance && startTimes.length > 0 && (
              <div className="px-3 pb-3 space-y-2">
                {durationMinutes > maxDuration && (
                  <p className="text-xs text-destructive">
                    Duree max sur ce pont : {formatDuration(maxDuration)}.
                    Reduisez la duree pour voir les creneaux.
                  </p>
                )}

                {/* Free slot ranges */}
                <div className="space-y-1.5">
                  {bridge.freeSlots
                    .filter((s) => timeToMinutes(s.end) - timeToMinutes(s.start) >= durationMinutes)
                    .map((freeSlot, i) => {
                      const slotsInRange = startTimes.filter((t) => {
                        const m = timeToMinutes(t);
                        return m >= timeToMinutes(freeSlot.start) && m + durationMinutes <= timeToMinutes(freeSlot.end);
                      });

                      if (slotsInRange.length === 0) return null;

                      return (
                        <div key={i} className="space-y-1.5">
                          <p className="text-xs text-muted-foreground">
                            {freeSlot.start} &rarr; {freeSlot.end}
                            <span className="ml-1">
                              (max {formatDuration(freeSlot.maxDurationMinutes)})
                            </span>
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {slotsInRange.map((time) => {
                              const end = minutesToTime(timeToMinutes(time) + durationMinutes);
                              const active = isSelected && startTime === time;
                              return (
                                <button
                                  key={time}
                                  onClick={() => setSlot(bridge.id, time, durationMinutes)}
                                  className={cn(
                                    "px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors",
                                    active
                                      ? "bg-primary text-primary-foreground border-primary"
                                      : "bg-background hover:bg-muted border-border"
                                  )}
                                >
                                  {time} &rarr; {end}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
