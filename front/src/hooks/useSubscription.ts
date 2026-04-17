import { useMutation } from "@tanstack/react-query";
import api from "@/lib/api";

interface SubscriptionResponse {
  stripeClientSecret: string | null;
  amount: number;
  giftCardAmount?: number;
  stripeAmount?: number;
}

interface InitSubscriptionPayload {
  giftCardCodes?: string[];
}

export function useInitSubscription() {
  return useMutation({
    mutationFn: (data?: InitSubscriptionPayload) =>
      api.post<SubscriptionResponse>("/api/subscriptions", data ?? {}).then((r) => r.data),
  });
}
