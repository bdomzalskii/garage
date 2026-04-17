"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { useBookingStore } from "@/stores/booking";
import { useReservationStatus } from "@/hooks/useReservation";
import { clearPendingPayment } from "@/lib/pendingPayment";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const redirectStatus = searchParams.get("redirect_status");
  const reservationId = searchParams.get("reservation_id");

  const reset = useBookingStore((s) => s.reset);

  const { data: reservation, timedOut } = useReservationStatus(
    redirectStatus === "succeeded" && reservationId ? Number(reservationId) : null
  );

  useEffect(() => {
    if (reservation?.status === "confirmed") {
      reset();
      clearPendingPayment();
    }
  }, [reservation?.status, reset]);

  if (redirectStatus !== "succeeded") {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="mx-auto w-12 h-12 rounded-full bg-red-100 flex items-center justify-center text-2xl mb-2">
              ✕
            </div>
            <CardTitle>Paiement échoué</CardTitle>
            <CardDescription>
              Votre paiement n&apos;a pas pu être traité. Votre créneau a été
              libéré. Veuillez réessayer.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/reservation" className={buttonVariants()}>
              Réessayer
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!reservation || reservation.status === "pending_payment") {
    if (timedOut) {
      return (
        <div className="flex items-center justify-center min-h-[60vh] px-4">
          <Card className="w-full max-w-md text-center">
            <CardHeader>
              <CardTitle>Confirmation en attente</CardTitle>
              <CardDescription>
                La confirmation de votre paiement prend plus de temps que prévu.
                Votre réservation sera confirmée dès réception du paiement.
                Vérifiez vos emails ou contactez-nous si le problème persiste.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Link href="/dashboard/reservations" className={buttonVariants()}>
                Voir mes réservations
              </Link>
              <Link href="/reservation" className={buttonVariants({ variant: "outline" })}>
                Retour
              </Link>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center min-h-[60vh] text-muted-foreground text-sm">
        Confirmation du paiement en cours…
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-2xl mb-2">
            ✓
          </div>
          <CardTitle>Réservation confirmée</CardTitle>
          <CardDescription>
            Votre paiement a bien été reçu. Vous recevrez un email de
            confirmation avec tous les détails.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Link href="/dashboard/reservations" className={buttonVariants()}>
            Voir mes réservations
          </Link>
          <Link
            href="/reservation"
            className={buttonVariants({ variant: "outline" })}
          >
            Faire une nouvelle réservation
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense>
      <ConfirmationContent />
    </Suspense>
  );
}
