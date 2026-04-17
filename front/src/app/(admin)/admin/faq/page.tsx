"use client";

import { useState } from "react";
import { z } from "zod";
import {
  useAdminFaq,
  useCreateFaq,
  useUpdateFaq,
  useDeleteFaq,
} from "@/hooks/useAdminFaq";
import type { Faq } from "@/types/api";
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
  question: z.string().min(1, "Question requise"),
  answer: z.string().min(1, "Réponse requise"),
  position: z.coerce.number().int().min(0),
});

type FormValues = z.infer<typeof schema>;

const FIELDS = [
  { name: "question", label: "Question", required: true },
  { name: "answer", label: "Réponse", type: "textarea" as const, required: true },
  { name: "position", label: "Position", type: "number" as const },
];

export default function AdminFaqPage() {
  const { data: items, isLoading } = useAdminFaq();
  const { mutate: create, isPending: creating } = useCreateFaq();
  const { mutate: update, isPending: updating } = useUpdateFaq();
  const { mutate: deleteItem } = useDeleteFaq();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Faq | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Faq | null>(null);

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
        <h1 className="text-2xl font-semibold">FAQ</h1>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          Nouvelle entrée
        </Button>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium w-8">#</th>
              <th className="text-left px-4 py-2 font-medium">Question</th>
              <th className="text-left px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items?.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 text-muted-foreground">{item.position}</td>
                <td className="px-4 py-3">
                  <p className="font-medium">{item.question}</p>
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{item.answer}</p>
                </td>
                <td className="px-4 py-3 flex gap-2">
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
        title={editing ? "Modifier l'entrée FAQ" : "Nouvelle entrée FAQ"}
        fields={FIELDS}
        schema={schema}
        defaultValues={
          editing
            ? { question: editing.question, answer: editing.answer, position: editing.position }
            : { position: items?.length ?? 0 }
        }
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette entrée FAQ ?</AlertDialogTitle>
            <AlertDialogDescription>{deleteTarget?.question}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) deleteItem(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
