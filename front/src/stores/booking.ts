import { create } from "zustand";
import { minutesToTime, timeToMinutes } from "@/lib/timeUtils";

interface BookingState {
  selectedDate: string | null;
  selectedBridgeId: number | null;
  startTime: string | null;
  durationMinutes: number;
  interventionIds: number[];
  vehicleId: number | null;

  // derived
  endTime: () => string | null;

  // actions
  setDate: (date: string) => void;
  setSlot: (bridgeId: number, startTime: string, durationMinutes: number) => void;
  setDurationMinutes: (minutes: number) => void;
  toggleIntervention: (id: number) => void;
  setVehicleId: (id: number | null) => void;
  reset: () => void;
}

const DEFAULT_DURATION = 60;

export const useBookingStore = create<BookingState>()((set, get) => ({
  selectedDate: null,
  selectedBridgeId: null,
  startTime: null,
  durationMinutes: DEFAULT_DURATION,
  interventionIds: [],
  vehicleId: null,

  endTime: () => {
    const { startTime, durationMinutes } = get();
    if (!startTime) return null;
    return minutesToTime(timeToMinutes(startTime) + durationMinutes);
  },

  setDate: (date) =>
    set({
      selectedDate: date,
      selectedBridgeId: null,
      startTime: null,
    }),

  setSlot: (bridgeId, startTime, durationMinutes) =>
    set({ selectedBridgeId: bridgeId, startTime, durationMinutes }),

  setDurationMinutes: (minutes) => set({ durationMinutes: minutes }),

  toggleIntervention: (id) =>
    set((s) => ({
      interventionIds: s.interventionIds.includes(id)
        ? s.interventionIds.filter((i) => i !== id)
        : [...s.interventionIds, id],
    })),

  setVehicleId: (id) => set({ vehicleId: id }),

  reset: () =>
    set({
      selectedDate: null,
      selectedBridgeId: null,
      startTime: null,
      durationMinutes: DEFAULT_DURATION,
      interventionIds: [],
      vehicleId: null,
    }),
}));
