"use client";

import { useBookingStore } from "@/stores/booking";
import { formatDuration } from "@/lib/timeUtils";

const DEFAULT_MIN = 30;
const MAX = 480; // 8h
const STEP = 15;

const PRESETS = [30, 60, 90, 120, 180];

export default function DurationPicker({ minDuration }: { minDuration?: number } = {}) {
  const { durationMinutes, setDurationMinutes } = useBookingStore();

  const min = minDuration ?? DEFAULT_MIN;

  function decrease() {
    setDurationMinutes(Math.max(min, durationMinutes - STEP));
  }

  function increase() {
    setDurationMinutes(Math.min(MAX, durationMinutes + STEP));
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Durée</p>

      {/* Stepper */}
      <div className="flex items-center gap-3">
        <button
          onClick={decrease}
          disabled={durationMinutes <= min}
          className="w-8 h-8 rounded-full border flex items-center justify-center text-lg leading-none hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          −
        </button>
        <span className="min-w-[80px] text-center font-semibold text-lg tabular-nums">
          {formatDuration(durationMinutes)}
        </span>
        <button
          onClick={increase}
          disabled={durationMinutes >= MAX}
          className="w-8 h-8 rounded-full border flex items-center justify-center text-lg leading-none hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          +
        </button>
      </div>

      {/* Quick presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.filter((p) => p >= min).map((p) => (
          <button
            key={p}
            onClick={() => setDurationMinutes(p)}
            className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
              durationMinutes === p
                ? "bg-primary text-primary-foreground border-primary"
                : "hover:bg-muted border-border text-muted-foreground"
            }`}
          >
            {formatDuration(p)}
          </button>
        ))}
      </div>
    </div>
  );
}
