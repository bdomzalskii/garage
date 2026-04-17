import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { GiftCardAdmin, PaginatedResponse } from "@/types/api";

interface GiftCardFilters {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}

export function useAdminGiftCards(filters: GiftCardFilters = {}) {
  const params = new URLSearchParams();
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  if (filters.status) params.set("status", filters.status);
  if (filters.search) params.set("search", filters.search);

  return useQuery({
    queryKey: ["admin", "gift-cards", filters],
    queryFn: () =>
      api
        .get<PaginatedResponse<GiftCardAdmin>>(
          `/api/admin/gift-cards?${params.toString()}`
        )
        .then((r) => r.data),
  });
}

export function useAdminGiftCard(id: number) {
  return useQuery({
    queryKey: ["admin", "gift-cards", id],
    queryFn: () =>
      api.get<GiftCardAdmin>(`/api/admin/gift-cards/${id}`).then((r) => r.data),
  });
}

export function useCreateAdminGiftCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      amount: number;
      recipientEmail?: string;
      recipientName?: string;
    }) =>
      api
        .post<GiftCardAdmin>("/api/admin/gift-cards", data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gift-cards"] });
    },
  });
}

export function useDisableGiftCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api
        .patch<GiftCardAdmin>(`/api/admin/gift-cards/${id}/disable`)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gift-cards"] });
    },
  });
}

export function useEnableGiftCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api
        .patch<GiftCardAdmin>(`/api/admin/gift-cards/${id}/enable`)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gift-cards"] });
    },
  });
}
