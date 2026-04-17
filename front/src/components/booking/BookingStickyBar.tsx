"use client";

import { useBookingStore } from "@/stores/booking";
import { useMe, useMySubscription } from "@/hooks/useMe";
import { usePricing } from "@/hooks/usePricing";
import { formatDuration } from "@/lib/timeUtils";

function calcPrice(minutes: number, hourlyRate: number): number {
  return Math.round((minutes / 60) * hourlyRate * 100) / 100;
}

export default function BookingStickyBar() {
  const { selectedDate, selectedBridgeId, startTime, durationMinutes, endTime } = useBookingStore();
  const { data: me } = useMe();
  const { data: subscription } = useMySubscription();
  const { data: pricing } = usePricing();

  const et = endTime();
  const isSubscriber = subscription?.subscribed === true;
  const hourlyRate = me?.hourlyRate ?? (isSubscriber ? (pricing?.hourlyRateSubscriber ?? 20) : (pricing?.hourlyRateNormal ?? 25));
  const price = calcPrice(durationMinutes, hourlyRate);

  const hasSlot = !!(selectedBridgeId && startTime && et);

  return (
    <div className="flex items-center justify-between text-sm min-h-[20px]">
      <div className="text-muted-foreground truncate mr-3">
        {hasSlot ? (
          <span>
            {startTime} &rarr; {et}
            <span className="mx-1">&middot;</span>
            {formatDuration(durationMinutes)}
          </span>
        ) : selectedDate ? (
          <span>{formatDuration(durationMinutes)}</span>
        ) : (
          <span>Aucune selection</span>
        )}
      </div>
      <span className="font-semibold text-foreground whitespace-nowrap">
        {price.toLocaleString("fr-FR", {
          style: "currency",
          currency: "EUR",
        })}
      </span>
    </div>
  );
}
