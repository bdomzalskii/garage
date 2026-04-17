const KEY = "pending-payment";

interface PendingPayment {
  reservationId: number;
  clientSecret: string;
}

export function savePendingPayment(data: PendingPayment): void {
  sessionStorage.setItem(KEY, JSON.stringify(data));
}

export function getPendingPayment(): PendingPayment | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearPendingPayment(): void {
  sessionStorage.removeItem(KEY);
}
