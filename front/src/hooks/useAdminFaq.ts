import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Faq } from "@/types/api";

export interface FaqPayload {
  question: string;
  answer: string;
  position?: number;
}

export function useAdminFaq() {
  return useQuery({
    queryKey: ["admin", "faq"],
    queryFn: () => api.get<Faq[]>("/api/admin/faq").then((r) => r.data),
  });
}

export function useCreateFaq() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: FaqPayload) =>
      api.post<Faq>("/api/admin/faq", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "faq"] });
      qc.invalidateQueries({ queryKey: ["faq"] });
    },
  });
}

export function useUpdateFaq() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: FaqPayload & { id: number }) =>
      api.put<Faq>(`/api/admin/faq/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "faq"] });
      qc.invalidateQueries({ queryKey: ["faq"] });
    },
  });
}

export function useDeleteFaq() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/faq/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "faq"] });
      qc.invalidateQueries({ queryKey: ["faq"] });
    },
  });
}
