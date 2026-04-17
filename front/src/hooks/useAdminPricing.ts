import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import type { Pricing } from "@/types/api";

export function useAdminPricing() {
  return useQuery({
    queryKey: ["admin", "pricing"],
    queryFn: () => api.get<Pricing>("/api/admin/pricing").then((r) => r.data),
  });
}

export function useUpdatePricing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<{
      hourlyRateNormal: number;
      hourlyRateSubscriber: number;
      subscriptionPriceCents: number;
      subscriptionDurationDays: number;
    }>) => api.put("/api/admin/pricing", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "pricing"] });
      qc.invalidateQueries({ queryKey: ["pricing"] });
      toast.success("Tarifs mis à jour.");
    },
    onError: () => toast.error("Erreur lors de la mise à jour des tarifs."),
  });
}
