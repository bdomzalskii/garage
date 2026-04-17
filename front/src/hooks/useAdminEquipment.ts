import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Equipment } from "@/types/api";

interface EquipmentPayload {
  name: string;
  description?: string;
}

export function useAdminEquipment() {
  return useQuery({
    queryKey: ["admin", "equipment"],
    queryFn: () => api.get<Equipment[]>("/api/admin/equipment").then((r) => r.data),
  });
}

export function useCreateEquipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: EquipmentPayload) =>
      api.post<Equipment>("/api/admin/equipment", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "equipment"] }),
  });
}

export function useUpdateEquipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: EquipmentPayload & { id: number }) =>
      api.put<Equipment>(`/api/admin/equipment/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "equipment"] }),
  });
}

export function useDeleteEquipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/equipment/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "equipment"] }),
  });
}
