import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { useAuthStore } from "@/stores/auth";

export function useStripeCustomerSession(enabled = true) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());

  return useQuery({
    queryKey: ["stripe", "customer-session"],
    queryFn: () =>
      api
        .get<{ clientSecret: string }>("/api/stripe/customer-session")
        .then((r) => r.data.clientSecret),
    enabled: enabled && isAuthenticated,
    staleTime: 20 * 60 * 1000, // CustomerSession expires in 30 min
    gcTime: 25 * 60 * 1000,
    retry: false,
  });
}
