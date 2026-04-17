"use client";

import { useEffect } from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useState } from "react";
import { getStripe } from "@/lib/stripe";
import { useReservationStatus } from "@/hooks/useReservation";
import { useStripeCustomerSession } from "@/hooks/useStripeCustomerSession";
import { clearPendingPayment } from "@/lib/pendingPayment";
import { formatDuration } from "@/lib/timeUtils";
import { Button } from "@/components/ui/button";

function StripeForm({
  reservationId,
  onAbandon,
}: {
  reservationId: number;
  onAbandon: () => void;
}) {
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
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />

      {stripeError && (
        <p className="text-sm text-destructive">{stripeError}</p>
      )}

      <div className="flex gap-3">
        <Button
          type="submit"
          disabled={!stripe || submitting}
          className="flex-1"
        >
          {submitting ? "Paiement en cours…" : "Confirmer le paiement"}
        </Button>
        <Button type="button" variant="outline" onClick={onAbandon}>
          Abandonner
        </Button>
      </div>
    </form>
  );
}

interface Props {
  reservationId: number;
  clientSecret: string;
  onDone: () => void;
}

export default function PendingPaymentResume({
  reservationId,
  clientSecret,
  onDone,
}: Props) {
  const { data: reservation, isLoading } = useReservationStatus(reservationId);
  const { data: customerSessionClientSecret } = useStripeCustomerSession();

  const isExpired =
    reservation &&
    (reservation.status === "cancelled" || reservation.status === "confirmed" || reservation.status === "completed");

  useEffect(() => {
    if (isExpired) {
      clearPendingPayment();
    }
  }, [isExpired]);

  function handleAbandon() {
    clearPendingPayment();
    onDone();
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-muted-foreground text-sm">
        Chargement…
      </div>
    );
  }

  if (isExpired) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">
            {reservation.status === "cancelled"
              ? "Votre réservation a expiré. Le créneau a été libéré."
              : "Votre réservation a déjà été traitée."}
          </p>
          <button onClick={onDone} className="text-sm underline">
            Faire une nouvelle réservation
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 max-w-lg mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reprendre le paiement</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Vous avez une réservation en attente de paiement.
        </p>
      </div>

      {reservation && (
        <div className="rounded-lg border p-5 space-y-2">
          <p className="font-semibold text-base">Récapitulatif</p>
          <div className="text-sm space-y-1 text-muted-foreground">
            <p>
              <span className="text-foreground font-medium">
                {reservation.bridge.name}
              </span>
              {" · "}
              {new Date(reservation.startDatetime).toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
            <p>
              {new Date(reservation.startDatetime).toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              →{" "}
              {new Date(reservation.endDatetime).toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              <span className="text-foreground">
                ({formatDuration(reservation.durationMinutes)})
              </span>
            </p>
          </div>
          <div className="flex items-end justify-between pt-1 border-t">
            <p className="text-sm text-muted-foreground">
              {reservation.hourlyRate} €/h
            </p>
            <p className="text-2xl font-bold">
              {reservation.totalPrice.toLocaleString("fr-FR", {
                style: "currency",
                currency: "EUR",
              })}
            </p>
          </div>
        </div>
      )}

      <Elements
        stripe={getStripe()}
        options={{
          clientSecret,
          ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
          locale: "fr",
        }}
      >
        <StripeForm
          reservationId={reservationId}
          onAbandon={handleAbandon}
        />
      </Elements>
    </div>
  );
}
