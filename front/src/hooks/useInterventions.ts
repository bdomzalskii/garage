import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Intervention } from "@/types/api";

export function useInterventions() {
  return useQuery({
    queryKey: ["interventions"],
    queryFn: () =>
      api.get<Intervention[]>("/api/interventions").then((r) => r.data),
    staleTime: 10 * 60 * 1000,
  });
}
