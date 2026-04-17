import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type {
  GiftCard,
  GiftCardValidation,
  PurchaseGiftCardResponse,
} from "@/types/api";
import type { PurchaseGiftCardFormValues } from "@/schemas/giftCard";

export function usePurchaseGiftCard() {
  return useMutation({
    mutationFn: (data: PurchaseGiftCardFormValues) =>
      api
        .post<PurchaseGiftCardResponse>("/api/gift-cards/purchase", data)
        .then((r) => r.data),
  });
}

export function useGiftCardStatus(id: number | null) {
  return useQuery({
    queryKey: ["gift-card-status", id],
    queryFn: () =>
      api
        .get<{ id: number; status: string; code: string | null }>(
          `/api/gift-cards/${id}/status`
        )
        .then((r) => r.data),
    enabled: id !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && status !== "pending_payment") return false;
      return 2000;
    },
  });
}

export function useMyGiftCards() {
  return useQuery({
    queryKey: ["me", "gift-cards"],
    queryFn: () => api.get<GiftCard[]>("/api/me/gift-cards").then((r) => r.data),
  });
}

export function useValidateGiftCard() {
  return useMutation({
    mutationFn: (code: string) =>
      api
        .post<GiftCardValidation>("/api/me/gift-cards/validate", { code })
        .then((r) => r.data),
  });
}
