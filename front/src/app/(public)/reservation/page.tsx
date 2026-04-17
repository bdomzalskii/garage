"use client";

import { useState, useEffect } from "react";
import { useBookingStore } from "@/stores/booking";
import { useAvailability } from "@/hooks/useAvailability";
import { useMyReservations } from "@/hooks/useMe";
import { useAuthStore } from "@/stores/auth";
import { getPendingPayment } from "@/lib/pendingPayment";
import ReservationCalendar from "@/components/booking/ReservationCalendar";
import DurationPicker from "@/components/booking/DurationPicker";
import BridgeTimeline from "@/components/booking/BridgeTimeline";
import InterventionPicker from "@/components/booking/InterventionPicker";
import PaymentSection from "@/components/booking/PaymentSection";
import BookingWizard from "@/components/booking/BookingWizard";
import PendingPaymentResume from "@/components/booking/PendingPaymentResume";
import { Separator } from "@/components/ui/separator";

export default function ReservationPage() {
  const { selectedDate } = useBookingStore();
  const { data: availability, isLoading } = useAvailability(selectedDate);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
  const { data: myReservations } = useMyReservations(isAuthenticated);

  const [pendingPayment, setPendingPayment] = useState<{
    reservationId: number;
    clientSecret: string;
  } | null>(null);

  useEffect(() => {
    setPendingPayment(getPendingPayment());
  }, []);

  if (pendingPayment) {
    return (
      <PendingPaymentResume
        reservationId={pendingPayment.reservationId}
        clientSecret={pendingPayment.clientSecret}
        onDone={() => setPendingPayment(null)}
      />
    );
  }

  return (
    <>
      {/* Mobile: wizard */}
      <div className="lg:hidden">
        <BookingWizard />
      </div>

      {/* Desktop: existing layout */}
      <div className="hidden lg:block px-4 py-6 max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Réserver un pont</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Choisissez votre créneau et configurez votre intervention.
          </p>
        </div>

        <div className="grid grid-cols-[320px_1fr] gap-6">
          <div className="space-y-5">
            <div className="rounded-lg border p-4">
              <ReservationCalendar />
            </div>
            <div className="rounded-lg border p-4">
              <DurationPicker />
            </div>
          </div>

          <div className="rounded-lg border p-4 min-h-[300px]">
            <BridgeTimeline
              availability={availability ?? null}
              isLoading={isLoading}
              userReservations={myReservations}
            />
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-[1fr_400px] gap-6">
          <InterventionPicker />
          <PaymentSection availability={availability ?? null} />
        </div>
      </div>
    </>
  );
}
