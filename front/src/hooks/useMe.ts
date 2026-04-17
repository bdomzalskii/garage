import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import type { User, Reservation, Subscription, PaymentRecord } from "@/types/api";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<User>("/api/me").then((r) => r.data),
  });
}

export function useMyReservations(enabled = true) {
  return useQuery({
    queryKey: ["me", "reservations"],
    queryFn: () =>
      api.get<Reservation[]>("/api/me/reservations").then((r) => r.data),
    enabled,
  });
}

export function useMySubscription() {
  return useQuery({
    queryKey: ["me", "subscription"],
    queryFn: () =>
      api.get<Subscription>("/api/me/subscription").then((r) => r.data),
  });
}

export function useMyPayments() {
  return useQuery({
    queryKey: ["me", "payments"],
    queryFn: () =>
      api.get<PaymentRecord[]>("/api/me/payments").then((r) => r.data),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Partial<Pick<User, "firstName" | "lastName" | "email" | "phone" | "address" | "city" | "postalCode">>) =>
      api.put<User>("/api/me", data).then((r) => r.data),
    onSuccess: (user) => {
      queryClient.setQueryData(["me"], user);
      toast.success("Profil mis à jour.");
    },
    onError: () => toast.error("Erreur lors de la mise à jour du profil."),
  });
}
