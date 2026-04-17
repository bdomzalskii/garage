import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import type { Reservation, PaginatedResponse } from "@/types/api";

export function useMaintenanceStuckReservations() {
  return useQuery({
    queryKey: ["admin", "reservations", "maintenance-stuck"],
    queryFn: () =>
      api.get<Reservation[]>("/api/admin/bridges/maintenance/reservations").then((r) => r.data),
  });
}

export interface ReservationFilters {
  page?: number;
  limit?: number;
  status?: string | null;
  bridgeId?: number | null;
  search?: string;
}

export function useAdminReservations(filters: ReservationFilters = {}) {
  const { page = 1, limit = 20, status, bridgeId, search } = filters;

  return useQuery({
    queryKey: ["admin", "reservations", { page, limit, status, bridgeId, search }],
    queryFn: () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (status) params.set("status", status);
      if (bridgeId) params.set("bridgeId", String(bridgeId));
      if (search) params.set("search", search);

      return api
        .get<PaginatedResponse<Reservation>>(`/api/admin/reservations?${params}`)
        .then((r) => r.data);
    },
    placeholderData: keepPreviousData,
  });
}

export function useAdminReservationsByRange(from: string, to: string) {
  return useQuery({
    queryKey: ["admin", "reservations", "range", from, to],
    queryFn: () =>
      api
        .get<Reservation[]>(`/api/admin/reservations?from=${from}&to=${to}`)
        .then((r) => r.data),
    enabled: !!from && !!to,
  });
}

export function useAdminReservationsByDate(date: string) {
  return useQuery({
    queryKey: ["admin", "reservations", "date", date],
    queryFn: () =>
      api
        .get<Reservation[]>(`/api/admin/reservations?date=${date}`)
        .then((r) => r.data),
    enabled: !!date,
  });
}

export function useAdminReservation(id: number) {
  return useQuery({
    queryKey: ["admin", "reservations", id],
    queryFn: () =>
      api.get<Reservation>(`/api/admin/reservations/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

function updateReservationInCache(
  qc: ReturnType<typeof useQueryClient>,
  id: number,
  updater: (r: Reservation) => Reservation,
) {
  qc.setQueriesData<PaginatedResponse<Reservation>>(
    { queryKey: ["admin", "reservations"] },
    (old) => old ? { ...old, items: old.items.map((r) => (r.id === id ? updater(r) : r)) } : old,
  );
}

export function useCancelReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/api/admin/reservations/${id}/cancel`).then((r) => r.data),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["admin", "reservations"] });
      const previous = qc.getQueriesData<PaginatedResponse<Reservation>>({ queryKey: ["admin", "reservations"] });
      updateReservationInCache(qc, id, (r) => ({ ...r, status: "cancelled" as const }));
      return { previous };
    },
    onError: (_err, _id, context) => {
      context?.previous.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error("Erreur lors de l'annulation.");
    },
    onSuccess: () => toast.success("Réservation annulée."),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin", "reservations"] }),
  });
}

export function useCompleteReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/api/admin/reservations/${id}/complete`).then((r) => r.data),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["admin", "reservations"] });
      const previous = qc.getQueriesData<PaginatedResponse<Reservation>>({ queryKey: ["admin", "reservations"] });
      updateReservationInCache(qc, id, (r) => ({ ...r, status: "completed" as const }));
      return { previous };
    },
    onError: (_err, _id, context) => {
      context?.previous.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error("Erreur lors de la complétion.");
    },
    onSuccess: () => toast.success("Réservation marquée terminée."),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin", "reservations"] }),
  });
}

export function useUpdateReservationNotes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: number; notes: string }) =>
      api
        .put(`/api/admin/reservations/${id}/notes`, { notes })
        .then((r) => r.data),
    onMutate: async ({ id, notes }) => {
      await qc.cancelQueries({ queryKey: ["admin", "reservations"] });
      const previous = qc.getQueriesData<PaginatedResponse<Reservation>>({ queryKey: ["admin", "reservations"] });
      updateReservationInCache(qc, id, (r) => ({ ...r, notes }));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      context?.previous.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error("Erreur lors de l'enregistrement des notes.");
    },
    onSuccess: () => toast.success("Notes enregistrées."),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin", "reservations"] }),
  });
}

export function useRescheduleReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, startDatetime, bridgeId }: { id: number; startDatetime: string; bridgeId: number }) =>
      api
        .patch<Reservation>(`/api/admin/reservations/${id}/reschedule`, { startDatetime, bridgeId })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "reservations"] });
      toast.success("Réservation décalée.");
    },
    onError: () => toast.error("Erreur lors du décalage."),
  });
}
