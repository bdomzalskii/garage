import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { DayAvailability, CalendarDay, AvailabilityLevel } from "@/types/api";

const AVAILABILITY_LEVELS = new Set<string>(["high", "medium", "low", "full"]);

export function useAvailabilityCalendar(month: string) {
  return useQuery({
    queryKey: ["availability", "calendar", month],
    queryFn: () =>
      api
        .get<Record<string, string>>(`/api/availability/calendar?month=${month}`)
        .then((r) =>
          Object.entries(r.data).map(([date, status]): CalendarDay => {
            const isOpen = status !== "closed";
            const level = AVAILABILITY_LEVELS.has(status) ? (status as AvailabilityLevel) : undefined;
            return {
              date,
              isOpen,
              hasAvailability: isOpen && status !== "full",
              availabilityLevel: level,
            };
          })
        ),
    enabled: !!month,
    staleTime: 5 * 60 * 1000,
  });
}

export function useAvailability(date: string | null) {
  return useQuery({
    queryKey: ["availability", date],
    queryFn: () =>
      api
        .get<DayAvailability>(`/api/availability?date=${date}`)
        .then((r) => r.data),
    enabled: !!date,
  });
}
