"use client";

import { useState } from "react";
import { z } from "zod";
import {
  useAdminInterventions,
  useCreateIntervention,
  useUpdateIntervention,
  useDeleteIntervention,
  useInterventionEquipment,
  useAddEquipmentToIntervention,
  useRemoveEquipmentFromIntervention,
} from "@/hooks/useAdminInterventions";
import { useAdminEquipment } from "@/hooks/useAdminEquipment";
import type { Intervention } from "@/types/api";
import ItemDialog from "@/components/admin/ItemDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

const schema = z.object({
  name: z.string().min(1, "Nom requis"),
  description: z.string().optional(),
  estimatedDuration: z.coerce.number().min(15, "Minimum 15 min"),
});

type FormValues = z.infer<typeof schema>;

const FIELDS = [
  { name: "name", label: "Nom", required: true },
  { name: "description", label: "Description", type: "textarea" as const },
  { name: "estimatedDuration", label: "Durée (min)", type: "number" as const },
];

function EquipmentPanel({ intervention }: { intervention: Intervention }) {
  const { data: linked } = useInterventionEquipment(intervention.id);
  const { data: allEquipment } = useAdminEquipment();
  const { mutate: addEq } = useAddEquipmentToIntervention();
  const { mutate: removeEq } = useRemoveEquipmentFromIntervention();
  const [selectedEqId, setSelectedEqId] = useState<string>("");

  const linkedIds = new Set(linked?.map((e) => e.id));
  const available = allEquipment?.filter((e) => !linkedIds.has(e.id));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">Équipements liés</p>
        {linked?.length ? (
          <div className="flex flex-wrap gap-2">
            {linked.map((e) => (
              <Badge key={e.id} variant="secondary" className="gap-1">
                {e.name}
                <button
                  onClick={() =>
                    removeEq({ interventionId: intervention.id, equipmentId: e.id })
                  }
                  className="ml-1 hover:text-destructive"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Aucun équipement lié.</p>
        )}
      </div>

      {available?.length ? (
        <div className="flex gap-2">
          <Select value={selectedEqId} onValueChange={(v) => setSelectedEqId(v ?? "")}>
            <SelectTrigger className="flex-1">
              <SelectValue>
                {available?.find((e) => String(e.id) === selectedEqId)?.name ?? "Ajouter un équipement…"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {available.map((e) => (
                <SelectItem key={e.id} value={String(e.id)}>
                  {e.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            disabled={!selectedEqId}
            onClick={() => {
              addEq({
                interventionId: intervention.id,
                equipmentId: Number(selectedEqId),
              });
              setSelectedEqId("");
            }}
          >
            Ajouter
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminInterventionsPage() {
  const { data: interventions, isLoading } = useAdminInterventions();
  const { mutate: create, isPending: creating } = useCreateIntervention();
  const { mutate: update, isPending: updating } = useUpdateIntervention();
  const { mutate: deleteItem } = useDeleteIntervention();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Intervention | null>(null);
  const [eqTarget, setEqTarget] = useState<Intervention | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Intervention | null>(null);

  function handleSubmit(data: FormValues) {
    if (editing) {
      update({ id: editing.id, ...data }, { onSuccess: () => setDialogOpen(false) });
    } else {
      create(data, { onSuccess: () => setDialogOpen(false) });
    }
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Interventions</h1>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          Nouvelle intervention
        </Button>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Durée</th>
              <th className="text-left px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {interventions?.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <td className="px-4 py-3">
                  <p className="font-medium">{item.name}</p>
                  {item.description && (
                    <p className="text-xs text-muted-foreground">{item.description}</p>
                  )}
                </td>
                <td className="px-4 py-3">{item.estimatedDuration} min</td>
                <td className="px-4 py-3 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEqTarget(item)}>
                    Équipements
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setEditing(item); setDialogOpen(true); }}
                  >
                    Modifier
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(item)}>
                    Supprimer
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ItemDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        isPending={creating || updating}
        title={editing ? "Modifier l'intervention" : "Nouvelle intervention"}
        fields={FIELDS}
        schema={schema}
        defaultValues={editing ? { name: editing.name, description: editing.description ?? undefined, estimatedDuration: editing.estimatedDuration ?? undefined } : undefined}
      />

      <Dialog open={!!eqTarget} onOpenChange={(o) => !o && setEqTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Équipements — {eqTarget?.name}</DialogTitle>
          </DialogHeader>
          {eqTarget && <EquipmentPanel intervention={eqTarget} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer {deleteTarget?.name} ?</AlertDialogTitle>
            <AlertDialogDescription>Cette action est irréversible.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget) deleteItem(deleteTarget.id); setDeleteTarget(null); }}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
