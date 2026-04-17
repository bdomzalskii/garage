"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { getStripe } from "@/lib/stripe";
import { useReservationStatus, useModifyReservation } from "@/hooks/useReservation";
import { useStripeCustomerSession } from "@/hooks/useStripeCustomerSession";
import { useAvailability } from "@/hooks/useAvailability";
import { useBookingStore } from "@/stores/booking";
import { useMyReservations } from "@/hooks/useMe";
import ReservationCalendar from "@/components/booking/ReservationCalendar";
import DurationPicker from "@/components/booking/DurationPicker";
import MobileSlotPicker from "@/components/booking/MobileSlotPicker";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { formatDuration, toISODateTime } from "@/lib/timeUtils";
import { cn } from "@/lib/utils";

const STEPS = [
  { label: "Date", shortLabel: "Date" },
  { label: "Creneau", shortLabel: "Creneau" },
  { label: "Confirmation", shortLabel: "Confirmer" },
] as const;

function calcPrice(minutes: number, hourlyRate: number): number {
  return Math.round((minutes / 60) * hourlyRate * 100) / 100;
}

function StripeForm({ reservationId }: { reservationId: number }) {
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
        return_url: `${window.location.origin}/reservation/confirmation?reservation_id=${reservationId}&redirect_status=succeeded`,
      },
    });

    if (error) {
      setStripeError(error.message ?? "Erreur de paiement.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {stripeError && (
        <p className="text-sm text-destructive">{stripeError}</p>
      )}
      <Button type="submit" disabled={!stripe || submitting} className="w-full">
        {submitting ? "Paiement en cours..." : "Confirmer le paiement"}
      </Button>
    </form>
  );
}

export default function ModifyReservationPage() {
  const params = useParams();
  const id = Number(params.id);
  const { data: reservation, isLoading: loadingReservation } = useReservationStatus(id);
  const {
    selectedDate,
    selectedBridgeId,
    startTime,
    durationMinutes,
    endTime,
    setDate,
    setSlot,
    reset,
  } = useBookingStore();

  const { data: availability, isLoading: loadingAvailability } = useAvailability(selectedDate);
  const { data: myReservations } = useMyReservations();
  const { mutate: modifyReservation, isPending, error: modifyError } = useModifyReservation(id);

  const [step, setStep] = useState(0);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const { data: customerSessionClientSecret } = useStripeCustomerSession(!!clientSecret);
  const [success, setSuccess] = useState(false);
  const initRef = useRef(false);

  // Initialize booking store from current reservation
  useEffect(() => {
    if (!reservation || initRef.current) return;
    initRef.current = true;

    const startDt = new Date(reservation.startDatetime);
    const date = reservation.startDatetime.slice(0, 10); // YYYY-MM-DD
    const time = `${startDt.getHours().toString().padStart(2, "0")}:${startDt.getMinutes().toString().padStart(2, "0")}`;

    setDate(date);
    // setDate resets bridgeId/startTime, so set slot after
    setTimeout(() => {
      setSlot(reservation.bridge.id, time, reservation.durationMinutes);
    }, 0);
  }, [reservation, setDate, setSlot]);

  // Cleanup on unmount
  useEffect(() => () => reset(), [reset]);

  const et = endTime();
  const canGoToSlot = !!selectedDate;
  const canGoToConfirm = !!(selectedBridgeId && startTime);

  const bridge = availability?.bridges.find((b) => b.id === selectedBridgeId);
  const newPrice = reservation ? calcPrice(durationMinutes, reservation.hourlyRate) : 0;
  const oldPrice = reservation?.totalPrice ?? 0;
  const priceDiff = Math.round((newPrice - oldPrice) * 100) / 100;

  function canAdvance(fromStep: number): boolean {
    if (fromStep === 0) return canGoToSlot;
    if (fromStep === 1) return canGoToConfirm;
    return false;
  }

  function next() {
    if (step < STEPS.length - 1 && canAdvance(step)) setStep(step + 1);
  }

  function prev() {
    if (step > 0) setStep(step - 1);
  }

  function handleModify() {
    if (!selectedDate || !startTime || !et) return;
    modifyReservation(
      {
        startDatetime: toISODateTime(selectedDate, startTime),
        endDatetime: toISODateTime(selectedDate, et),
        bridgeId: selectedBridgeId ?? undefined,
      },
      {
        onSuccess: (data) => {
          if (data.stripeClientSecret) {
            setClientSecret(data.stripeClientSecret);
          } else {
            setSuccess(true);
          }
        },
      },
    );
  }

  if (loadingReservation) {
    return <p className="text-sm text-muted-foreground">Chargement...</p>;
  }

  if (!reservation) {
    return <p className="text-sm text-destructive">Reservation introuvable.</p>;
  }

  if (reservation.status !== "confirmed") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">
          Seules les reservations confirmees peuvent etre modifiees.
        </p>
        <Link href="/dashboard/reservations" className={buttonVariants({ variant: "outline" })}>
          Retour
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div className="space-y-4 text-center py-8">
        <div className="mx-auto w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-2xl">
          ✓
        </div>
        <h2 className="text-lg font-semibold">Reservation modifiee</h2>
        <p className="text-sm text-muted-foreground">
          Votre reservation a ete mise a jour. Vous recevrez un email de confirmation.
        </p>
        <Link href="/dashboard/reservations" className={buttonVariants()}>
          Voir mes reservations
        </Link>
      </div>
    );
  }

  if (clientSecret) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Paiement du supplement</h1>
        <p className="text-sm text-muted-foreground">
          Supplement de{" "}
          <span className="font-semibold text-foreground">
            {priceDiff.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
          </span>{" "}
          a regler pour confirmer la modification.
        </p>
        <Elements
          stripe={getStripe()}
          options={{
            clientSecret,
            ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
            locale: "fr",
          }}
        >
          <StripeForm reservationId={id} />
        </Elements>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/reservations"
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Retour
        </Link>
        <h1 className="text-xl font-semibold">Modifier la reservation</h1>
      </div>

      {/* Current reservation summary */}
      <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
        <p className="font-medium">Reservation actuelle</p>
        <p className="text-muted-foreground">
          {reservation.bridge.name} &middot;{" "}
          {new Date(reservation.startDatetime).toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <p className="text-muted-foreground">
          {new Date(reservation.startDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
          {" → "}
          {new Date(reservation.endDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
          {" "}({formatDuration(reservation.durationMinutes)})
          {" · "}
          {reservation.totalPrice.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
        </p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1">
        {STEPS.map((s, i) => (
          <button
            key={i}
            onClick={() => {
              if (i <= step) setStep(i);
              else {
                for (let j = step; j < i; j++) {
                  if (!canAdvance(j)) return;
                }
                setStep(i);
              }
            }}
            className="flex-1 flex flex-col items-center gap-1"
          >
            <div
              className={cn(
                "h-1 w-full rounded-full transition-colors",
                i <= step ? "bg-primary" : "bg-muted",
              )}
            />
            <span
              className={cn(
                "text-[11px] transition-colors",
                i === step
                  ? "text-foreground font-medium"
                  : i < step
                    ? "text-primary"
                    : "text-muted-foreground",
              )}
            >
              {s.shortLabel}
            </span>
          </button>
        ))}
      </div>

      {/* Step content */}
      {step === 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Nouvelle date et duree</h2>
            <p className="text-sm text-muted-foreground">
              Choisissez la nouvelle date et la duree souhaitee.
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <ReservationCalendar />
          </div>
          <div className="rounded-lg border p-3">
            <DurationPicker minDuration={reservation.durationMinutes} />
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Nouveau creneau</h2>
            <p className="text-sm text-muted-foreground">
              Selectionnez un pont et un horaire de debut.
            </p>
          </div>
          <MobileSlotPicker
            availability={availability ?? null}
            isLoading={loadingAvailability}
            userReservations={myReservations}
          />
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Confirmer la modification</h2>
          </div>

          <div className="rounded-lg border p-4 space-y-3">
            <div className="text-sm space-y-1">
              <p>
                <span className="font-medium">{bridge?.name ?? "Pont"}</span>
                {" · "}
                {selectedDate && new Date(selectedDate + "T12:00:00").toLocaleDateString("fr-FR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
              <p>
                {startTime} → {et}{" "}
                <span className="text-foreground">({formatDuration(durationMinutes)})</span>
              </p>
            </div>

            <div className="border-t pt-3 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Ancien prix</span>
                <span>{oldPrice.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Nouveau prix</span>
                <span className="font-medium">{newPrice.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              {priceDiff > 0 && (
                <div className="flex justify-between text-sm pt-1 border-t">
                  <span className="font-medium">Supplement a payer</span>
                  <span className="font-semibold">
                    +{priceDiff.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                  </span>
                </div>
              )}
            </div>
          </div>

          {modifyError && (
            <p className="text-sm text-destructive">
              {(modifyError as import("axios").AxiosError<{ message: string }>).response?.data?.message
                ?? "Une erreur est survenue. Veuillez reessayer."}
            </p>
          )}

          <Button className="w-full" onClick={handleModify} disabled={isPending}>
            {isPending
              ? "Modification en cours..."
              : priceDiff > 0
                ? `Modifier et payer ${priceDiff.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}`
                : "Confirmer la modification"}
          </Button>
        </div>
      )}

      {/* Navigation buttons */}
      {step < 2 && (
        <div className="flex gap-3">
          {step > 0 && (
            <Button variant="outline" onClick={prev} className="flex-1">
              Retour
            </Button>
          )}
          <Button onClick={next} disabled={!canAdvance(step)} className="flex-1">
            Suivant
          </Button>
        </div>
      )}
    </div>
  );
}
