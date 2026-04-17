import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Intervention, Equipment } from "@/types/api";

export interface InterventionPayload {
  name: string;
  description?: string;
  estimatedDuration: number;
}

export function useAdminInterventions() {
  return useQuery({
    queryKey: ["admin", "interventions"],
    queryFn: () =>
      api.get<Intervention[]>("/api/admin/interventions").then((r) => r.data),
  });
}

export function useInterventionEquipment(id: number) {
  return useQuery({
    queryKey: ["admin", "interventions", id, "equipment"],
    queryFn: () =>
      api
        .get<Equipment[]>(`/api/interventions/${id}/equipment`)
        .then((r) => r.data),
    enabled: !!id,
  });
}

export function useCreateIntervention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: InterventionPayload) =>
      api.post<Intervention>("/api/admin/interventions", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "interventions"] }),
  });
}

export function useUpdateIntervention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: InterventionPayload & { id: number }) =>
      api
        .put<Intervention>(`/api/admin/interventions/${id}`, data)
        .then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "interventions"] }),
  });
}

export function useDeleteIntervention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/interventions/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "interventions"] }),
  });
}

export function useAddEquipmentToIntervention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      interventionId,
      equipmentId,
    }: {
      interventionId: number;
      equipmentId: number;
    }) =>
      api
        .post(
          `/api/admin/interventions/${interventionId}/equipment/${equipmentId}`
        )
        .then((r) => r.data),
    onSuccess: (_data, { interventionId }) =>
      qc.invalidateQueries({
        queryKey: ["admin", "interventions", interventionId, "equipment"],
      }),
  });
}

export function useRemoveEquipmentFromIntervention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      interventionId,
      equipmentId,
    }: {
      interventionId: number;
      equipmentId: number;
    }) =>
      api
        .delete(
          `/api/admin/interventions/${interventionId}/equipment/${equipmentId}`
        )
        .then((r) => r.data),
    onSuccess: (_data, { interventionId }) =>
      qc.invalidateQueries({
        queryKey: ["admin", "interventions", interventionId, "equipment"],
      }),
  });
}
