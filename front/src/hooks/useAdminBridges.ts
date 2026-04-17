import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { BridgeAdmin, BridgeType, MaintenancePreviewItem, MaintenanceApplyResult } from "@/types/api";

interface BridgePayload {
  name: string;
  type: BridgeType;
}

export function useAdminBridges() {
  return useQuery({
    queryKey: ["admin", "bridges"],
    queryFn: () => api.get<BridgeAdmin[]>("/api/admin/bridges").then((r) => r.data),
  });
}

export function useCreateBridge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BridgePayload) =>
      api.post<BridgeAdmin>("/api/admin/bridges", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "bridges"] }),
  });
}

export function useUpdateBridge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: BridgePayload & { id: number }) =>
      api.put<BridgeAdmin>(`/api/admin/bridges/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "bridges"] }),
  });
}

export function useDeleteBridge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/bridges/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "bridges"] }),
  });
}

export function useBridgeMaintenancePreview(bridgeId: number | null) {
  return useQuery({
    queryKey: ["admin", "bridges", bridgeId, "maintenance-preview"],
    queryFn: () =>
      api
        .get<MaintenancePreviewItem[]>(`/api/admin/bridges/${bridgeId}/maintenance/preview`)
        .then((r) => r.data),
    enabled: bridgeId !== null,
  });
}

export function useRemoveMaintenance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/api/admin/bridges/${id}/maintenance`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "bridges"] });
      qc.invalidateQueries({ queryKey: ["admin", "reservations"] });
    },
  });
}

export function useApplyMaintenance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      assignments,
    }: {
      id: number;
      assignments: { reservationId: number; bridgeId: number }[];
    }) =>
      api
        .patch<MaintenanceApplyResult>(`/api/admin/bridges/${id}/maintenance`, { assignments })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "bridges"] });
      qc.invalidateQueries({ queryKey: ["admin", "reservations"] });
    },
  });
}
