import { useState, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { CreateReservationResponse, ModifyReservationResponse, Reservation } from "@/types/api";

interface CreateReservationPayload {
  bridgeId: number;
  startDatetime: string;
  endDatetime: string;
  interventionIds: number[];
  vehicleId?: number | null;
  giftCardCodes?: string[];
}

interface ModifyReservationPayload {
  startDatetime: string;
  endDatetime: string;
  bridgeId?: number;
}

const POLLING_TIMEOUT_MS = 30_000;

export function useReservationStatus(id: number | null) {
  const pollingRef = useRef<{ id: number | null; startedAt: number }>({ id: null, startedAt: 0 });
  const [timedOut, setTimedOut] = useState(false);

  const query = useQuery({
    queryKey: ["reservation", id],
    queryFn: () =>
      api.get<Reservation>(`/api/reservations/${id}`).then((r) => r.data),
    enabled: id !== null,
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      if (status === "confirmed" || status === "cancelled" || status === "completed") return false;

      if (pollingRef.current.id !== id) {
        pollingRef.current = { id, startedAt: Date.now() };
        setTimedOut(false);
      }

      if (Date.now() - pollingRef.current.startedAt > POLLING_TIMEOUT_MS) {
        setTimedOut(true);
        return false;
      }
      return 2000;
    },
  });

  return { ...query, timedOut };
}

export function useCreateReservation() {
  return useMutation({
    mutationFn: (data: CreateReservationPayload) =>
      api
        .post<CreateReservationResponse>("/api/reservations", data)
        .then((r) => r.data),
  });
}

export function useModifyReservation(id: number) {
  return useMutation({
    mutationFn: (data: ModifyReservationPayload) =>
      api
        .put<ModifyReservationResponse>(`/api/reservations/${id}`, data)
        .then((r) => r.data),
  });
}
