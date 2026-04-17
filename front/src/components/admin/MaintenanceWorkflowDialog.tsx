"use client";

import { useState, useEffect } from "react";
import { CheckIcon, XIcon } from "lucide-react";
import {
  useBridgeMaintenancePreview,
  useApplyMaintenance,
  useAdminBridges,
} from "@/hooks/useAdminBridges";
import type { MaintenancePreviewItem } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  bridgeId: number;
  bridgeName: string;
  open: boolean;
  onClose: () => void;
  onSuccess: (reassignedCount: number, stuckCount: number) => void;
}

export default function MaintenanceWorkflowDialog({
  bridgeId,
  bridgeName,
  open,
  onClose,
  onSuccess,
}: Props) {
  const [previewEnabled, setPreviewEnabled] = useState(false);
  const [userOverrides, setUserOverrides] = useState<Record<number, number | null>>({});

  const { data: bridges } = useAdminBridges();
  const { data: preview, isLoading: previewLoading } = useBridgeMaintenancePreview(
    previewEnabled ? bridgeId : null
  );
  const { mutate: applyMaintenance, isPending: applying } = useApplyMaintenance();

  const step = !previewEnabled
    ? "confirm"
    : previewLoading || preview === undefined || preview.length === 0
      ? "loading"
      : "review";

  function handleClose() {
    setPreviewEnabled(false);
    setUserOverrides({});
    onClose();
  }

  // Auto-apply when preview is empty (no reservations to reassign)
  useEffect(() => {
    if (!previewEnabled || previewLoading || preview === undefined || preview.length !== 0) return;

    applyMaintenance(
      { id: bridgeId, assignments: [] },
      {
        onSuccess: () => {
          onSuccess(0, 0);
          handleClose();
        },
      }
    );
  }, [previewEnabled, previewLoading, preview]); // eslint-disable-line react-hooks/exhaustive-deps

  function getAssignmentValue(item: MaintenancePreviewItem): number | null {
    if (item.reservation.id in userOverrides) return userOverrides[item.reservation.id] ?? null;
    return item.suggestedBridge?.id ?? null;
  }

  function handleConfirm() {
    setPreviewEnabled(true);
  }

  function handleApply() {
    const reassignable = preview?.filter((item) => item.suggestedBridge !== null) ?? [];
    const finalAssignments = reassignable
      .map((item) => ({ reservationId: item.reservation.id, bridgeId: getAssignmentValue(item) }))
      .filter((a): a is { reservationId: number; bridgeId: number } => a.bridgeId !== null);

    applyMaintenance(
      { id: bridgeId, assignments: finalAssignments },
      {
        onSuccess: (data) => {
          onSuccess(data.reassigned.length, data.stuck.length);
          handleClose();
        },
      }
    );
  }

  const availableBridges =
    bridges?.filter((b) => b.id !== bridgeId && !b.isMaintenance) ?? [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-2xl">
        {step === "confirm" && (
          <>
            <DialogHeader>
              <DialogTitle>Mettre {bridgeName} en maintenance ?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Cette action rendra le pont indisponible à la réservation. Les créneaux
              futurs déjà réservés seront passés en revue avant d&apos;être réassignés.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>
                Annuler
              </Button>
              <Button onClick={handleConfirm}>Continuer</Button>
            </DialogFooter>
          </>
        )}

        {step === "loading" && (
          <>
            <DialogHeader>
              <DialogTitle>Vérification des réservations…</DialogTitle>
            </DialogHeader>
            <p className="py-6 text-center text-sm text-muted-foreground">
              Chargement en cours…
            </p>
          </>
        )}

        {step === "review" && preview && (() => {
          const reassignable = preview.filter((item) => item.suggestedBridge !== null);
          const noAlternative = preview.filter((item) => item.suggestedBridge === null);
          return (
            <>
              <DialogHeader>
                <DialogTitle>
                  {preview.length} réservation{preview.length > 1 ? "s" : ""} impactée
                  {preview.length > 1 ? "s" : ""}
                </DialogTitle>
              </DialogHeader>

              <div className="mt-1 max-h-[28rem] space-y-4 overflow-y-auto pr-1">
                {reassignable.length > 0 && (
                  <div className="space-y-2">
                    {noAlternative.length > 0 && (
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        Déplaçables ({reassignable.length})
                      </p>
                    )}
                    {reassignable.map((item) => (
                      <ReassignRow
                        key={item.reservation.id}
                        item={item}
                        availableBridges={availableBridges}
                        value={getAssignmentValue(item)}
                        onChange={(v) =>
                          setUserOverrides((prev) => ({ ...prev, [item.reservation.id]: v }))
                        }
                      />
                    ))}
                  </div>
                )}

                {noAlternative.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Aucun pont disponible ({noAlternative.length}) — à traiter manuellement
                    </p>
                    {noAlternative.map((item) => (
                      <StuckRow key={item.reservation.id} item={item} />
                    ))}
                  </div>
                )}
              </div>

              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={handleClose}>
                  Annuler
                </Button>
                <Button onClick={handleApply} disabled={applying}>
                  {applying ? "Application…" : "Appliquer"}
                </Button>
              </DialogFooter>
            </>
          );
        })()}
      </DialogContent>
    </Dialog>
  );
}

function ReservationInfo({ item }: { item: MaintenancePreviewItem }) {
  const start = new Date(item.reservation.startDatetime);
  const end = new Date(item.reservation.endDatetime);
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium">
        {item.reservation.user.firstName} {item.reservation.user.lastName}
      </p>
      <p className="text-xs text-muted-foreground">
        {start.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
        {" · "}
        {start.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
        {" → "}
        {end.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
      </p>
    </div>
  );
}

function ReassignRow({
  item,
  availableBridges,
  value,
  onChange,
}: {
  item: MaintenancePreviewItem;
  availableBridges: { id: number; name: string }[];
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const selectedName = value !== null
    ? (availableBridges.find((b) => b.id === value)?.name ?? "— À traiter —")
    : "— À traiter —";

  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <ReservationInfo item={item} />

      <div className="w-44 shrink-0">
        <Select
          value={value !== null ? String(value) : "none"}
          onValueChange={(v) => onChange(v === "none" ? null : Number(v))}
        >
          <SelectTrigger size="sm" className="w-full">
            <SelectValue>{selectedName}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">— À traiter —</SelectItem>
            {availableBridges.map((b) => (
              <SelectItem key={b.id} value={String(b.id)}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-5 shrink-0">
        {value !== null ? (
          <CheckIcon className="size-4 text-green-600" />
        ) : (
          <XIcon className="size-4 text-muted-foreground" />
        )}
      </div>
    </div>
  );
}

function StuckRow({ item }: { item: MaintenancePreviewItem }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
      <ReservationInfo item={item} />
      <Badge variant="destructive" className="shrink-0 text-xs">
        Aucun pont dispo
      </Badge>
    </div>
  );
}
