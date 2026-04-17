"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  useAdminReservations,
  useCancelReservation,
  useCompleteReservation,
  useUpdateReservationNotes,
  useMaintenanceStuckReservations,
} from "@/hooks/useAdminReservations";
import { useAdminBridges } from "@/hooks/useAdminBridges";
import type { Reservation } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_VARIANTS } from "@/lib/reservationStatus";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import AdminReservationTimeline from "@/components/admin/AdminReservationTimeline";
import RescheduleDialog from "@/components/admin/RescheduleDialog";

function NotesDialog({
  reservation,
  onClose,
}: {
  reservation: Reservation;
  onClose: () => void;
}) {
  const { mutate: updateNotes, isPending } = useUpdateReservationNotes();
  const { register, handleSubmit } = useForm({
    defaultValues: { notes: reservation.adminNotes ?? "" },
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Notes — Réservation #{reservation.id}</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={handleSubmit(({ notes }) =>
          updateNotes({ id: reservation.id, notes }, { onSuccess: onClose })
        )}
        className="space-y-4"
      >
        <div className="space-y-1">
          <Label>Notes internes</Label>
          <Textarea rows={4} {...register("notes")} />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function ReservationRow({
  r,
  onNotes,
  onReschedule,
  onComplete,
  onCancel,
}: {
  r: Reservation;
  onNotes: (r: Reservation) => void;
  onReschedule: (r: Reservation) => void;
  onComplete: (r: Reservation) => void;
  onCancel: (r: Reservation) => void;
}) {
  return (
    <tr className="hover:bg-muted/30">
      <td className="px-4 py-3 text-muted-foreground">#{r.id}</td>
      <td className="px-4 py-3 font-medium">
        {r.user ? `${r.user.firstName} ${r.user.lastName}` : "Inconnu"}
      </td>
      <td className="px-4 py-3 font-medium">{r.bridge.name}</td>
      <td className="px-4 py-3">
        {new Date(r.startDatetime).toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </td>
      <td className="px-4 py-3">
        {new Date(r.startDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
        {" → "}
        {new Date(r.endDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
      </td>
      <td className="px-4 py-3">
        {r.totalPrice.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
      </td>
      <td className="px-4 py-3">
        <Badge variant={RESERVATION_STATUS_VARIANTS[r.status]}>
          {RESERVATION_STATUS_LABELS[r.status]}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onNotes(r)}>
            Notes
          </Button>
          {r.status === "confirmed" && (
            <>
              <Button size="sm" variant="outline" onClick={() => onReschedule(r)}>
                Décaler
              </Button>
              <Button size="sm" variant="outline" onClick={() => onComplete(r)}>
                Terminer
              </Button>
              <Button size="sm" variant="destructive" onClick={() => onCancel(r)}>
                Annuler
              </Button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

const TABLE_HEADER = (
  <thead className="bg-muted/50">
    <tr>
      <th className="text-left px-4 py-2 font-medium">#</th>
      <th className="text-left px-4 py-2 font-medium">Client</th>
      <th className="text-left px-4 py-2 font-medium">Pont</th>
      <th className="text-left px-4 py-2 font-medium">Date</th>
      <th className="text-left px-4 py-2 font-medium">Créneau</th>
      <th className="text-left px-4 py-2 font-medium">Montant</th>
      <th className="text-left px-4 py-2 font-medium">Statut</th>
      <th className="text-left px-4 py-2 font-medium">Actions</th>
    </tr>
  </thead>
);

export default function AdminReservationsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [bridgeFilter, setBridgeFilter] = useState<number | null>(null);

  const { data, isLoading } = useAdminReservations({
    page,
    search: search || undefined,
    status: statusFilter,
    bridgeId: bridgeFilter,
  });
  const { data: bridges } = useAdminBridges();
  const { data: stuckReservations, isLoading: stuckLoading } = useMaintenanceStuckReservations();
  const { mutate: cancel } = useCancelReservation();
  const { mutate: complete } = useCompleteReservation();

  const [notesTarget, setNotesTarget] = useState<Reservation | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null);
  const [completeTarget, setCompleteTarget] = useState<Reservation | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Reservation | null>(null);

  const reservations = data?.items;
  const totalPages = data ? Math.ceil(data.total / data.limit) : 1;
  const stuckCount = stuckReservations?.length ?? 0;

  if (isLoading && !data) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Réservations</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const params = new URLSearchParams();
            if (statusFilter) params.set("status", statusFilter);
            if (bridgeFilter) params.set("bridgeId", String(bridgeFilter));
            if (search) params.set("search", search);
            window.open(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/reservations/export?${params}`, "_blank");
          }}
        >
          Exporter CSV
        </Button>
      </div>

      <Tabs defaultValue="list" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="list">Liste</TabsTrigger>
          <TabsTrigger value="timeline">Planning</TabsTrigger>
          <TabsTrigger value="maintenance" className="relative">
            Maintenance
            {stuckCount > 0 && (
              <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-semibold text-destructive-foreground">
                {stuckCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <Input
              placeholder="Rechercher un client…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-64"
            />
            <Select
              value={statusFilter ?? "all"}
              onValueChange={(v) => { setStatusFilter(v === "all" ? null : v); setPage(1); }}
            >
              <SelectTrigger className="w-44">
                <SelectValue>
                  {statusFilter ? RESERVATION_STATUS_LABELS[statusFilter as keyof typeof RESERVATION_STATUS_LABELS] : "Tous les statuts"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {Object.entries(RESERVATION_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={bridgeFilter !== null ? String(bridgeFilter) : "all"}
              onValueChange={(v) => { setBridgeFilter(v === "all" ? null : Number(v)); setPage(1); }}
            >
              <SelectTrigger className="w-44">
                <SelectValue>
                  {bridgeFilter !== null ? bridges?.find((b) => b.id === bridgeFilter)?.name ?? "Pont" : "Tous les ponts"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les ponts</SelectItem>
                {bridges?.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border overflow-auto">
            <table className="w-full text-sm">
              {TABLE_HEADER}
              <tbody className="divide-y">
                {reservations?.map((r) => (
                  <ReservationRow
                    key={r.id}
                    r={r}
                    onNotes={setNotesTarget}
                    onReschedule={setRescheduleTarget}
                    onComplete={setCompleteTarget}
                    onCancel={setCancelTarget}
                  />
                ))}
                {reservations?.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      Aucune réservation trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                {data?.total} résultat{(data?.total ?? 0) > 1 ? "s" : ""} — page {page}/{totalPages}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Précédent
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                  Suivant
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="timeline">
          <AdminReservationTimeline
            onSelectReservation={(r) => setNotesTarget(r)}
          />
        </TabsContent>

        <TabsContent value="maintenance">
          {stuckLoading ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : stuckCount === 0 ? (
            <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Aucune réservation en attente de traitement suite à une maintenance.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                Ces réservations sont sur un pont en maintenance. Décalez-les ou annulez-les.
              </p>
              <div className="rounded-lg border overflow-auto">
                <table className="w-full text-sm">
                  {TABLE_HEADER}
                  <tbody className="divide-y">
                    {stuckReservations?.map((r) => (
                      <ReservationRow
                        key={r.id}
                        r={r}
                        onNotes={setNotesTarget}
                        onReschedule={setRescheduleTarget}
                        onComplete={setCompleteTarget}
                        onCancel={setCancelTarget}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Notes dialog */}
      <Dialog open={!!notesTarget} onOpenChange={(o) => !o && setNotesTarget(null)}>
        {notesTarget && (
          <NotesDialog
            reservation={notesTarget}
            onClose={() => setNotesTarget(null)}
          />
        )}
      </Dialog>

      {/* Reschedule dialog */}
      <RescheduleDialog
        reservation={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
      />

      {/* Complete confirm */}
      <AlertDialog open={!!completeTarget} onOpenChange={(o) => !o && setCompleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Marquer comme terminée ?</AlertDialogTitle>
            <AlertDialogDescription>
              Réservation #{completeTarget?.id} — {completeTarget?.bridge.name}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (completeTarget) complete(completeTarget.id); setCompleteTarget(null); }}>
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel confirm */}
      <AlertDialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler la réservation ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le remboursement sera automatique si la réservation commence dans plus de 24h.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Retour</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (cancelTarget) cancel(cancelTarget.id); setCancelTarget(null); }}>
              Annuler la réservation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
