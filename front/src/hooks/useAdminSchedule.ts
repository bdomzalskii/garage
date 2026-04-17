import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { DaySchedule, Closure, SpecialOpening } from "@/types/api";

interface SchedulePayload {
  isOpen: boolean;
  openTime?: string | null;
  closeTime?: string | null;
  breakStartTime?: string | null;
  breakEndTime?: string | null;
}

type ClosurePayload =
  | { isFullDay: true; startDate: string; endDate: string; reason?: string }
  | { isFullDay: false; date: string; startTime: string; endTime: string; reason?: string };

interface OpeningPayload {
  date: string;
  openTime: string;
  closeTime: string;
  breakStartTime?: string | null;
  breakEndTime?: string | null;
  reason?: string;
}

export function useAdminSchedule() {
  return useQuery({
    queryKey: ["admin", "schedule"],
    queryFn: () =>
      api.get<DaySchedule[]>("/api/admin/schedule").then((r) => r.data),
  });
}

export function useUpdateDaySchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      dayOfWeek,
      ...data
    }: SchedulePayload & { dayOfWeek: number }) =>
      api
        .put(`/api/admin/schedule/${dayOfWeek}`, data)
        .then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "schedule"] }),
  });
}

export function useAdminClosures() {
  return useQuery({
    queryKey: ["admin", "closures"],
    queryFn: () =>
      api.get<Closure[]>("/api/admin/closures").then((r) => r.data),
  });
}

export function useCreateClosure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ClosurePayload) =>
      api.post<Closure>("/api/admin/closures", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "closures"] }),
  });
}

export function useDeleteClosure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/closures/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "closures"] }),
  });
}

export function useAdminOpenings() {
  return useQuery({
    queryKey: ["admin", "openings"],
    queryFn: () =>
      api.get<SpecialOpening[]>("/api/admin/openings").then((r) => r.data),
  });
}

export function useCreateOpening() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: OpeningPayload) =>
      api.post<SpecialOpening>("/api/admin/openings", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "openings"] }),
  });
}

export function useDeleteOpening() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/openings/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "openings"] }),
  });
}
