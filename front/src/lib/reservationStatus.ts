import type { ReservationStatus } from "@/types/api";

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  pending_payment: "En attente de paiement",
  confirmed: "Confirmée",
  completed: "Terminée",
  cancelled: "Annulée",
};

export const RESERVATION_STATUS_VARIANTS: Record<
  ReservationStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  pending_payment: "outline",
  confirmed: "default",
  completed: "secondary",
  cancelled: "destructive",
};
