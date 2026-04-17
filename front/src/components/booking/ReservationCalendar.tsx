"use client";

import { useState, useEffect, useRef } from "react";
import { useBookingStore } from "@/stores/booking";
import { useAvailabilityCalendar, useAvailability } from "@/hooks/useAvailability";
import { buildCalendarGrid, dateToString, timeToMinutes, nowMinutes } from "@/lib/timeUtils";
import { cn } from "@/lib/utils";
import type { AvailabilityLevel } from "@/types/api";

const DAYS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];
const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const DOT_COLORS: Record<AvailabilityLevel, string> = {
  high: "bg-emerald-500",
  medium: "bg-amber-500",
  low: "bg-red-500",
  full: "",
};

export default function ReservationCalendar() {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1); // 1-indexed

  const { selectedDate, setDate } = useBookingStore();

  const monthStr = `${viewYear}-${viewMonth.toString().padStart(2, "0")}`;
  const { data: calendarData } = useAvailabilityCalendar(monthStr);

  const availabilityMap = new Map(
    calendarData?.map((d) => [d.date, d]) ?? []
  );

  const days = buildCalendarGrid(viewYear, viewMonth);
  const todayStr = dateToString(today);

  const { data: todayAvailability } = useAvailability(todayStr);
  const isTodayPastClosing = (() => {
    if (!todayAvailability?.isOpen || !todayAvailability.openingHours) return true;
    return nowMinutes() >= timeToMinutes(todayAvailability.openingHours.close);
  })();

  const hasAutoSelected = useRef(false);
  useEffect(() => {
    if (hasAutoSelected.current || selectedDate || !calendarData?.length) return;
    const firstAvailable = calendarData.find((d) => {
      if (!d.hasAvailability) return false;
      if (d.date < todayStr) return false;
      if (d.date === todayStr && isTodayPastClosing) return false;
      return true;
    });
    if (firstAvailable) {
      setDate(firstAvailable.date);
      hasAutoSelected.current = true;
    }
  }, [calendarData, selectedDate, todayStr, isTodayPastClosing, setDate]);

  function prevMonth() {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <div className="select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={prevMonth}
          className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          ‹
        </button>
        <span className="font-medium text-sm">
          {MONTHS[viewMonth - 1]} {viewYear}
        </span>
        <button
          onClick={nextMonth}
          className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          ›
        </button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 mb-1">
        {DAYS.map((d) => (
          <div key={d} className="text-center text-xs text-muted-foreground py-1 font-medium">
            {d}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-0.5">
        {days.map((day, i) => {
          const dayStr = dateToString(day);
          const isCurrentMonth = day.getMonth() + 1 === viewMonth;
          const isToday = dayStr === todayStr;
          const isPast = dayStr < todayStr || (isToday && isTodayPastClosing);
          const info = availabilityMap.get(dayStr);
          const isClosed = info ? !info.isOpen : false;
          const isFull = info?.availabilityLevel === "full";
          const isSelected = dayStr === selectedDate;
          const isDisabled = isPast || isClosed || isFull || !isCurrentMonth;
          const dotColor = info?.availabilityLevel ? DOT_COLORS[info.availabilityLevel] : "";

          return (
            <button
              key={i}
              disabled={isDisabled}
              onClick={() => setDate(dayStr)}
              className={cn(
                "relative aspect-square flex items-center justify-center rounded text-sm transition-colors",
                !isCurrentMonth && "opacity-0 pointer-events-none",
                isDisabled && isCurrentMonth && "text-muted-foreground/40 cursor-not-allowed",
                !isDisabled && "hover:bg-muted cursor-pointer",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary/90",
                isToday && !isSelected && "font-semibold underline",
              )}
            >
              {day.getDate()}
              {dotColor && !isSelected && !isDisabled && (
                <span className={cn(
                  "absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full",
                  dotColor,
                )} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
