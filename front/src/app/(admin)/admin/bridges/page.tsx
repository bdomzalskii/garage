"use client";

import { useState } from "react";
import {
  useAdminBridges,
  useCreateBridge,
  useUpdateBridge,
  useDeleteBridge,
  useRemoveMaintenance,
} from "@/hooks/useAdminBridges";
import type { BridgeAdmin } from "@/types/api";
import BridgeDialog from "@/components/admin/BridgeDialog";
import MaintenanceWorkflowDialog from "@/components/admin/MaintenanceWorkflowDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export default function AdminBridgesPage() {
  const { data: bridges, isLoading } = useAdminBridges();
  const { mutate: create, isPending: creating } = useCreateBridge();
  const { mutate: update, isPending: updating } = useUpdateBridge();
  const { mutate: deleteBridge } = useDeleteBridge();
  const { mutate: removeMaintenance } = useRemoveMaintenance();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BridgeAdmin | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BridgeAdmin | null>(null);
  const [maintenanceTarget, setMaintenanceTarget] = useState<BridgeAdmin | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(bridge: BridgeAdmin) {
    setEditing(bridge);
    setDialogOpen(true);
  }

  function handleSubmit(data: { name: string; type: "2_columns" | "4_columns" }) {
    if (editing) {
      update({ id: editing.id, ...data }, { onSuccess: () => setDialogOpen(false) });
    } else {
      create(data, { onSuccess: () => setDialogOpen(false) });
    }
  }

  function handleMaintenanceSuccess(reassignedCount: number, stuckCount: number) {
    if (reassignedCount === 0 && stuckCount === 0) {
      setSuccessMessage("Pont mis en maintenance.");
    } else if (stuckCount === 0) {
      setSuccessMessage(`Pont mis en maintenance. ${reassignedCount} réservation${reassignedCount > 1 ? "s" : ""} réassignée${reassignedCount > 1 ? "s" : ""}.`);
    } else {
      setSuccessMessage(
        `Pont mis en maintenance. ${reassignedCount} réassignée${reassignedCount > 1 ? "s" : ""}, ${stuckCount} à traiter manuellement (voir onglet Maintenance).`
      );
    }
    setTimeout(() => setSuccessMessage(null), 5000);
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Ponts</h1>
        <Button onClick={openCreate}>Nouveau pont</Button>
      </div>

      {successMessage && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
          {successMessage}
        </p>
      )}

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Type</th>
              <th className="text-left px-4 py-2 font-medium">Statut</th>
              <th className="text-left px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {bridges?.map((bridge) => (
              <tr key={bridge.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{bridge.name}</td>
                <td className="px-4 py-3">
                  <Badge variant="outline">
                    {bridge.type === "4_columns" ? "4 colonnes" : "2 colonnes"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  {bridge.isMaintenance ? (
                    <Badge variant="destructive">En maintenance</Badge>
                  ) : (
                    <Badge variant="secondary">Actif</Badge>
                  )}
                </td>
                <td className="px-4 py-3 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(bridge)}>
                    Modifier
                  </Button>
                  {bridge.isMaintenance ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => removeMaintenance(bridge.id)}
                    >
                      Retirer maintenance
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setMaintenanceTarget(bridge)}
                    >
                      Maintenance
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteTarget(bridge)}
                  >
                    Supprimer
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BridgeDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        isPending={creating || updating}
        defaultValues={editing ?? undefined}
      />

      {maintenanceTarget && (
        <MaintenanceWorkflowDialog
          bridgeId={maintenanceTarget.id}
          bridgeName={maintenanceTarget.name}
          open={maintenanceTarget !== null}
          onClose={() => setMaintenanceTarget(null)}
          onSuccess={handleMaintenanceSuccess}
        />
      )}

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer {deleteTarget?.name} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) deleteBridge(deleteTarget.id);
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
