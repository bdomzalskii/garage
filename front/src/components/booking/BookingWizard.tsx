"use client";

import { useState } from "react";
import { useBookingStore } from "@/stores/booking";
import { useAvailability } from "@/hooks/useAvailability";
import { useMyReservations } from "@/hooks/useMe";
import { useAuthStore } from "@/stores/auth";
import ReservationCalendar from "./ReservationCalendar";
import DurationPicker from "./DurationPicker";
import MobileSlotPicker from "./MobileSlotPicker";
import InterventionPicker from "./InterventionPicker";
import PaymentSection from "./PaymentSection";
import BookingStickyBar from "./BookingStickyBar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = [
  { label: "Date", shortLabel: "Date" },
  { label: "Creneau", shortLabel: "Creneau" },
  { label: "Options", shortLabel: "Options" },
  { label: "Paiement", shortLabel: "Payer" },
] as const;

export default function BookingWizard() {
  const [step, setStep] = useState(0);
  const { selectedDate, selectedBridgeId, startTime } = useBookingStore();
  const { data: availability, isLoading } = useAvailability(selectedDate);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
  const { data: myReservations } = useMyReservations(isAuthenticated);

  const canGoToSlot = !!selectedDate;
  const canGoToOptions = !!(selectedBridgeId && startTime);
  const canGoToPayment = canGoToOptions;

  function canAdvance(fromStep: number): boolean {
    switch (fromStep) {
      case 0: return canGoToSlot;
      case 1: return canGoToOptions;
      case 2: return canGoToPayment;
      default: return false;
    }
  }

  function next() {
    if (step < STEPS.length - 1 && canAdvance(step)) {
      setStep(step + 1);
    }
  }

  function prev() {
    if (step > 0) setStep(step - 1);
  }

  function goTo(target: number) {
    if (target <= step) {
      setStep(target);
      return;
    }
    for (let i = step; i < target; i++) {
      if (!canAdvance(i)) return;
    }
    setStep(target);
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-4rem)]">
      {/* Step indicator */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-1">
          {STEPS.map((s, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className="flex-1 flex flex-col items-center gap-1"
            >
              <div
                className={cn(
                  "h-1 w-full rounded-full transition-colors",
                  i <= step ? "bg-primary" : "bg-muted"
                )}
              />
              <span
                className={cn(
                  "text-[11px] transition-colors",
                  i === step
                    ? "text-foreground font-medium"
                    : i < step
                      ? "text-primary"
                      : "text-muted-foreground"
                )}
              >
                {s.shortLabel}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Step content */}
      <div className="flex-1 px-4 py-4 overflow-y-auto">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Choisissez une date</h2>
              <p className="text-sm text-muted-foreground">
                Selectionnez le jour et la duree souhaitee.
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <ReservationCalendar />
            </div>
            <div className="rounded-lg border p-3">
              <DurationPicker />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Choisissez un creneau</h2>
              <p className="text-sm text-muted-foreground">
                Selectionnez un pont et un horaire de debut.
              </p>
            </div>
            <MobileSlotPicker
              availability={availability ?? null}
              isLoading={isLoading}
              userReservations={myReservations}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Options</h2>
              <p className="text-sm text-muted-foreground">
                Ajoutez des interventions si besoin.
              </p>
            </div>
            <InterventionPicker />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Recapitulatif</h2>
              <p className="text-sm text-muted-foreground">
                Verifiez et finalisez votre reservation.
              </p>
            </div>
            <PaymentSection availability={availability ?? null} />
          </div>
        )}
      </div>

      {/* Sticky bottom bar — not on payment step */}
      {step < 3 && (
        <div className="sticky bottom-0 border-t bg-background px-4 py-3 space-y-2">
          <BookingStickyBar />
          <div className="flex gap-3">
            {step > 0 && (
              <Button variant="outline" onClick={prev} className="flex-1">
                Retour
              </Button>
            )}
            <Button
              onClick={next}
              disabled={!canAdvance(step)}
              className="flex-1"
            >
              {step === 2 ? "Voir le recapitulatif" : "Suivant"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
