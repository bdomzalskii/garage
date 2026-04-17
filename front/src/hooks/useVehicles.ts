import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import type { Vehicle } from "@/types/api";
import type { VehicleFormValues } from "@/schemas/vehicle";

export function useVehicles() {
  return useQuery({
    queryKey: ["vehicles"],
    queryFn: () => api.get<Vehicle[]>("/api/me/vehicles").then((r) => r.data),
  });
}

export function useCreateVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: VehicleFormValues) =>
      api.post<Vehicle>("/api/me/vehicles", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      toast.success("Véhicule ajouté.");
    },
    onError: () => toast.error("Erreur lors de l'ajout du véhicule."),
  });
}

export function useUpdateVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: VehicleFormValues & { id: number }) =>
      api.put<Vehicle>(`/api/me/vehicles/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      toast.success("Véhicule mis à jour.");
    },
    onError: () => toast.error("Erreur lors de la mise à jour."),
  });
}

export function useDeleteVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/me/vehicles/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      toast.success("Véhicule supprimé.");
    },
    onError: () => toast.error("Erreur lors de la suppression."),
  });
}
