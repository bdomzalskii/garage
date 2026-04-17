import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Faq } from "@/types/api";

export function useFaq() {
  return useQuery({
    queryKey: ["faq"],
    queryFn: () => api.get<Faq[]>("/api/faq").then((r) => r.data),
    staleTime: 10 * 60 * 1000,
  });
}
