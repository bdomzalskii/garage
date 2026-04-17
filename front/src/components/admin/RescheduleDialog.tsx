"use client";

import { useState } from "react";
import type { Reservation } from "@/types/api";
import { useRescheduleReservation } from "@/hooks/useAdminReservations";
import { useAdminBridges } from "@/hooks/useAdminBridges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  reservation: Reservation | null;
  onClose: () => void;
}

function RescheduleForm({
  reservation,
  onClose,
  availableBridges,
}: {
  reservation: Reservation;
  onClose: () => void;
  availableBridges: { id: number; name: string; isMaintenance: boolean }[];
}) {
  const { mutate: reschedule, isPending } = useRescheduleReservation();
  const start = new Date(reservation.startDatetime);

  const [date, setDate] = useState(start.toISOString().slice(0, 10));
  const [time, setTime] = useState(
    start.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
  );
  const [bridgeId, setBridgeId] = useState(String(reservation.bridge.id));
  const [conflictError, setConflictError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setConflictError(null);

    const startDatetime = `${date}T${time}:00`;

    reschedule(
      { id: reservation.id, startDatetime, bridgeId: Number(bridgeId) },
      {
        onSuccess: onClose,
        onError: (err: unknown) => {
          const msg =
            (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
          setConflictError(msg ?? "Une erreur est survenue.");
        },
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Client :{" "}
        <span className="font-medium text-foreground">
          {reservation.user?.firstName} {reservation.user?.lastName}
        </span>
        {" · "}Durée : <span className="font-medium text-foreground">{reservation.durationMinutes} min</span>
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="reschedule-date">Nouvelle date</Label>
          <Input
            id="reschedule-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="reschedule-time">Heure de début</Label>
          <Input
            id="reschedule-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label>Pont</Label>
        <Select value={bridgeId} onValueChange={(v) => setBridgeId(v ?? "")}>
          <SelectTrigger className="w-full">
            <SelectValue>
              {availableBridges.find((b) => String(b.id) === bridgeId)?.name ?? "Sélectionner un pont"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {availableBridges.map((b) => (
              <SelectItem key={b.id} value={String(b.id)}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {conflictError && (
        <p className="text-sm text-destructive">{conflictError}</p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={isPending || !bridgeId}>
          {isPending ? "Enregistrement…" : "Confirmer le décalage"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function RescheduleDialog({ reservation, onClose }: Props) {
  const { data: bridges } = useAdminBridges();
  const availableBridges = bridges?.filter((b) => !b.isMaintenance) ?? [];

  return (
    <Dialog open={reservation !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Décaler la réservation #{reservation?.id}</DialogTitle>
        </DialogHeader>

        {reservation && (
          <RescheduleForm
            key={reservation.id}
            reservation={reservation}
            onClose={onClose}
            availableBridges={availableBridges}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
