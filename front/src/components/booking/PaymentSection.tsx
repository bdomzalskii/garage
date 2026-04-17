"use client";

import { useState, useEffect, useRef } from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { getStripe } from "@/lib/stripe";
import { useCreateReservation } from "@/hooks/useReservation";
import { useMe, useMySubscription } from "@/hooks/useMe";
import { usePricing } from "@/hooks/usePricing";
import { useVehicles } from "@/hooks/useVehicles";
import { useAuthStore } from "@/stores/auth";
import { useBookingStore } from "@/stores/booking";
import { formatDuration, toISODateTime } from "@/lib/timeUtils";
import { savePendingPayment, clearPendingPayment } from "@/lib/pendingPayment";
import { useValidateGiftCard } from "@/hooks/useGiftCards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import type { DayAvailability } from "@/types/api";

function calcPrice(minutes: number, hourlyRate: number): number {
  return Math.round((minutes / 60) * hourlyRate * 100) / 100;
}

// ---- Stripe payment form (rendered inside <Elements>) ----
function StripeForm({ onCancel, reservationId }: { onCancel: () => void; reservationId: number }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setStripeError(null);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/reservation/confirmation?reservation_id=${reservationId}`,
      },
    });

    if (error) {
      setStripeError(error.message ?? "Erreur de paiement.");
      setSubmitting(false);
    }
    // On success Stripe redirects automatically
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />

      {stripeError && (
        <p className="text-sm text-destructive">{stripeError}</p>
      )}

      <div className="flex gap-3">
        <Button type="submit" disabled={!stripe || submitting} className="flex-1">
          {submitting ? "Paiement en cours…" : "Confirmer le paiement"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Modifier
        </Button>
      </div>
    </form>
  );
}

// ---- Summary + pay button ----
interface Props {
  availability: DayAvailability | null;
}

export default function PaymentSection({ availability }: Props) {
  const { token } = useAuthStore();
  const { data: me } = useMe();
  const { data: subscription } = useMySubscription();
  const { data: pricing } = usePricing();
  const { data: vehicles } = useVehicles();
  const {
    selectedDate,
    selectedBridgeId,
    startTime,
    durationMinutes,
    interventionIds,
    vehicleId,
    setVehicleId,
    endTime,
  } = useBookingStore();

  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [customerSessionClientSecret, setCustomerSessionClientSecret] = useState<string | null>(null);
  const [reservationId, setReservationId] = useState<number | null>(null);
  const { mutate: createReservation, isPending, error } = useCreateReservation();

  // Gift card state
  const [giftCardOpen, setGiftCardOpen] = useState(false);
  const [giftCardInput, setGiftCardInput] = useState("");
  const [appliedCards, setAppliedCards] = useState<{ code: string; amount: number }[]>([]);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  const { mutate: validateGiftCard, isPending: isValidating } = useValidateGiftCard();

  const vehicleInitRef = useRef(false);
  useEffect(() => {
    if (!vehicleInitRef.current && vehicles) {
      const def = vehicles.find((v) => v.isDefault);
      setVehicleId(def?.id ?? null);
      vehicleInitRef.current = true;
    }
  }, [vehicles, setVehicleId]);

  const isSubscriber = subscription?.subscribed === true;
  const hourlyRate = me?.hourlyRate ?? (isSubscriber ? (pricing?.hourlyRateSubscriber ?? 20) : (pricing?.hourlyRateNormal ?? 25));
  const price = calcPrice(durationMinutes, hourlyRate);

  const bridge = availability?.bridges.find((b) => b.id === selectedBridgeId);
  const et = endTime();
  const isComplete = !!(selectedDate && selectedBridgeId && startTime && et);

  const giftCardTotal = appliedCards.reduce((sum, c) => sum + c.amount, 0);
  const remainingToPay = Math.max(0, price - giftCardTotal);
  const fullyPaidByGiftCards = remainingToPay === 0 && appliedCards.length > 0;

  function handleApplyGiftCard() {
    const code = giftCardInput.trim().toUpperCase();
    if (!code) return;
    if (appliedCards.some((c) => c.code === code)) {
      setGiftCardError("Cette carte est déjà appliquée.");
      return;
    }
    setGiftCardError(null);
    validateGiftCard(code, {
      onSuccess: (result) => {
        if (!result.valid || !result.remainingAmount) {
          setGiftCardError("Carte invalide, expirée ou sans solde.");
          return;
        }
        setAppliedCards((prev) => [
          ...prev,
          { code: result.code ?? code, amount: result.remainingAmount! },
        ]);
        setGiftCardInput("");
      },
      onError: () => setGiftCardError("Erreur lors de la validation."),
    });
  }

  function removeGiftCard(code: string) {
    setAppliedCards((prev) => prev.filter((c) => c.code !== code));
  }

  function handlePay() {
    if (!isComplete || !selectedDate || !startTime || !et) return;

    const giftCardCodes = appliedCards.map((c) => c.code);

    createReservation(
      {
        bridgeId: selectedBridgeId!,
        startDatetime: toISODateTime(selectedDate, startTime),
        endDatetime: toISODateTime(selectedDate, et),
        interventionIds,
        vehicleId: vehicleId,
        giftCardCodes: giftCardCodes.length > 0 ? giftCardCodes : undefined,
      },
      {
        onSuccess: (data) => {
          if (data.stripeClientSecret) {
            setReservationId(data.id);
            setClientSecret(data.stripeClientSecret);
            setCustomerSessionClientSecret(data.customerSessionClientSecret ?? null);
            savePendingPayment({ reservationId: data.id, clientSecret: data.stripeClientSecret });
          } else {
            // Fully paid by gift cards — redirect to confirmation
            window.location.href = `/reservation/confirmation?reservation_id=${data.id}&redirect_status=succeeded`;
          }
        },
      }
    );
  }

  function handleCancel() {
    setClientSecret(null);
    clearPendingPayment();
  }

  if (!isComplete) {
    return (
      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground text-center">
        Sélectionnez une date, un pont et un créneau pour continuer.
      </div>
    );
  }

  return (
    <div className="rounded-lg border p-5 space-y-4">
      {/* Summary */}
      <div className="space-y-2">
        <p className="font-semibold text-base">Récapitulatif</p>
        <div className="text-sm space-y-1 text-muted-foreground">
          <p>
            <span className="text-foreground font-medium">{bridge?.name}</span>
            {" · "}
            {new Date(selectedDate + "T12:00:00").toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <p>
            {startTime} → {et}{" "}
            <span className="text-foreground">({formatDuration(durationMinutes)})</span>
          </p>
          {interventionIds.length > 0 && (
            <p>{interventionIds.length} intervention(s) sélectionnée(s)</p>
          )}
        </div>

        {vehicles && vehicles.length === 0 && token && (
          <div className="flex items-center justify-between rounded-md bg-muted/50 border px-3 py-2">
            <p className="text-sm text-muted-foreground">Aucun véhicule enregistré.</p>
            <Link
              href="/dashboard/vehicles"
              className="text-sm font-medium underline underline-offset-2 hover:text-foreground transition-colors"
            >
              Ajouter un véhicule
            </Link>
          </div>
        )}

        {vehicles && vehicles.length > 0 && (
          <div className="space-y-1">
            <p className="text-sm font-medium">Véhicule concerné</p>
            <Select
              value={String(vehicleId ?? "none")}
              onValueChange={(v) => setVehicleId(v === "none" ? null : Number(v))}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {vehicleId == null
                    ? "Aucun véhicule"
                    : (() => {
                        const v = vehicles?.find((v) => v.id === vehicleId);
                        if (!v) return "Aucun véhicule";
                        return `${v.brand} ${v.model}${v.licensePlate ? ` — ${v.licensePlate.toUpperCase()}` : ""}`;
                      })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucun véhicule</SelectItem>
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={String(v.id)}>
                    {v.brand} {v.model}
                    {v.licensePlate ? ` — ${v.licensePlate.toUpperCase()}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex items-end justify-between pt-1 border-t">
          <div>
            <p className="text-sm text-muted-foreground">
              {isSubscriber ? "Tarif abonné" : "Tarif standard"} ·{" "}
              {hourlyRate} €/h
            </p>
            {!isSubscriber && token && (
              <p className="text-xs text-muted-foreground">
                <Link href="/dashboard/subscription" className="underline">
                  Passer abonné
                </Link>{" "}
                pour un tarif réduit
              </p>
            )}
          </div>
          <p className="text-2xl font-bold">
            {price.toLocaleString("fr-FR", {
              style: "currency",
              currency: "EUR",
            })}
          </p>
        </div>
      </div>

      {/* Gift cards */}
      {token && !clientSecret && (
        <div className="space-y-3 pt-2 border-t">
          {!giftCardOpen && appliedCards.length === 0 ? (
            <button
              type="button"
              onClick={() => setGiftCardOpen(true)}
              className="text-sm text-primary hover:underline"
            >
              J&apos;ai une carte cadeau
            </button>
          ) : (
            <>
              <p className="text-sm font-medium">Carte cadeau</p>
              <div className="flex gap-2">
                <Input
                  placeholder="MONKEY-XXXX-XXXX"
                  value={giftCardInput}
                  onChange={(e) => setGiftCardInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleApplyGiftCard()}
                  className="flex-1 font-mono text-xs uppercase"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleApplyGiftCard}
                  disabled={isValidating || !giftCardInput.trim()}
                >
                  {isValidating ? "…" : "Appliquer"}
                </Button>
              </div>
              {giftCardError && (
                <p className="text-xs text-destructive">{giftCardError}</p>
              )}
            </>
          )}
          {appliedCards.length > 0 && (
            <div className="space-y-1">
              {appliedCards.map((card) => (
                <div
                  key={card.code}
                  className="flex items-center justify-between text-sm bg-muted/50 rounded px-3 py-1.5"
                >
                  <span className="font-mono text-xs">{card.code}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      −{Math.min(card.amount, price - appliedCards.filter((c) => c.code !== card.code).reduce((s, c) => s + Math.min(c.amount, price - s), 0)).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeGiftCard(card.code)}
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
              {appliedCards.length > 0 && (
                <div className="flex justify-between text-sm pt-1">
                  <span className="text-muted-foreground">Reste à payer</span>
                  <span className="font-semibold">
                    {remainingToPay.toLocaleString("fr-FR", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Auth gate */}
      {!token ? (
        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Connectez-vous pour finaliser votre réservation.
          </p>
          <Link
            href="/login"
            className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-4 text-sm text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Se connecter
          </Link>
        </div>
      ) : clientSecret && reservationId ? (
        /* Stripe Payment Element */
        <Elements
          stripe={getStripe()}
          options={{
            clientSecret,
            ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
            locale: "fr",
          }}
        >
          <StripeForm onCancel={handleCancel} reservationId={reservationId} />
        </Elements>
      ) : (
        <>
          {error && (
            <p className="text-sm text-destructive">
              {(error as import("axios").AxiosError<{ message: string }>).response?.data?.message
                ?? "Ce créneau n'est plus disponible. Veuillez en choisir un autre."}
            </p>
          )}
          <Button
            className="w-full"
            onClick={handlePay}
            disabled={isPending}
          >
            {isPending
              ? "Création de la réservation…"
              : fullyPaidByGiftCards
                ? "Confirmer (carte cadeau)"
                : `Payer ${remainingToPay.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}`}
          </Button>
        </>
      )}
    </div>
  );
}
