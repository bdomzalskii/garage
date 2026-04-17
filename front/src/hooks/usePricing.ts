import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Pricing } from "@/types/api";

export function usePricing() {
  return useQuery({
    queryKey: ["pricing"],
    queryFn: () => api.get<Pricing>("/api/pricing").then((r) => r.data),
    staleTime: 1000 * 60 * 60, // 1h — pricing rarely changes
  });
}
