"use client";

import { useState } from "react";
import { z } from "zod";
import {
  useAdminEquipment,
  useCreateEquipment,
  useUpdateEquipment,
  useDeleteEquipment,
} from "@/hooks/useAdminEquipment";
import type { Equipment } from "@/types/api";
import ItemDialog from "@/components/admin/ItemDialog";
import { Button } from "@/components/ui/button";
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
});

type FormValues = z.infer<typeof schema>;

const FIELDS = [
  { name: "name", label: "Nom", required: true },
  { name: "description", label: "Description", type: "textarea" as const },
];

export default function AdminEquipmentPage() {
  const { data: equipment, isLoading } = useAdminEquipment();
  const { mutate: create, isPending: creating } = useCreateEquipment();
  const { mutate: update, isPending: updating } = useUpdateEquipment();
  const { mutate: deleteItem } = useDeleteEquipment();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);

  function handleSubmit(data: FormValues) {
    if (editing) {
      update({ id: editing.id, ...data }, { onSuccess: () => setDialogOpen(false) });
    } else {
      create(data, { onSuccess: () => setDialogOpen(false) });
    }
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Équipements</h1>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          Nouvel équipement
        </Button>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Description</th>
              <th className="text-left px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {equipment?.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{item.name}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {item.description ?? "—"}
                </td>
                <td className="px-4 py-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setEditing(item); setDialogOpen(true); }}
                  >
                    Modifier
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteTarget(item)}
                  >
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
        title={editing ? "Modifier l'équipement" : "Nouvel équipement"}
        fields={FIELDS}
        schema={schema}
        defaultValues={editing ?? undefined}
      />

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
