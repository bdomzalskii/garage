"use client";

import { useState, useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";

import { useVehicles, useCreateVehicle, useUpdateVehicle, useDeleteVehicle } from "@/hooks/useVehicles";
import { vehicleSchema, type VehicleFormValues } from "@/schemas/vehicle";
import type { Vehicle } from "@/types/api";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ---- Vehicle form dialog ----

interface VehicleDialogProps {
  open: boolean;
  onClose: () => void;
  vehicle?: Vehicle;
  isFirstVehicle: boolean;
}

function VehicleDialog({ open, onClose, vehicle, isFirstVehicle }: VehicleDialogProps) {
  const { mutate: create, isPending: creating } = useCreateVehicle();
  const { mutate: update, isPending: updating } = useUpdateVehicle();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    setError,
  } = useForm<VehicleFormValues>({ resolver: zodResolver(vehicleSchema) as Resolver<VehicleFormValues> });

  useEffect(() => {
    if (open) {
      reset({
        brand: vehicle?.brand ?? "",
        model: vehicle?.model ?? "",
        year: vehicle?.year ?? undefined,
        licensePlate: vehicle?.licensePlate ?? "",
        isDefault: vehicle?.isDefault ?? false,
      });
    }
  }, [open, vehicle, reset]);

  function onSubmit(data: VehicleFormValues) {
    const payload = {
      ...data,
      year: data.year || null,
      licensePlate: data.licensePlate || null,
    };

    const handleError = (err: unknown) => {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setError("licensePlate", {
          message: "Cette plaque d'immatriculation est déjà enregistrée.",
        });
      }
    };

    if (vehicle) {
      update({ id: vehicle.id, ...payload }, { onSuccess: onClose, onError: handleError });
    } else {
      create(payload, { onSuccess: onClose, onError: handleError });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{vehicle ? "Modifier le véhicule" : "Ajouter un véhicule"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {!vehicle && isFirstVehicle && (
            <p className="text-sm text-muted-foreground rounded-md bg-muted px-3 py-2">
              Ce véhicule sera défini comme véhicule par défaut car c&apos;est le premier.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="brand">Marque</Label>
              <Input id="brand" {...register("brand")} />
              {errors.brand && <p className="text-xs text-destructive">{errors.brand.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="model">Modèle</Label>
              <Input id="model" {...register("model")} />
              {errors.model && <p className="text-xs text-destructive">{errors.model.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="year">Année <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input id="year" type="number" min={1900} max={new Date().getFullYear()} {...register("year")} />
              {errors.year && <p className="text-xs text-destructive">{errors.year.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="licensePlate">Plaque <span className="text-muted-foreground">(optionnel)</span></Label>
              <Input id="licensePlate" {...register("licensePlate")} />
              {errors.licensePlate && <p className="text-xs text-destructive">{errors.licensePlate.message}</p>}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---- Main page ----

export default function VehiclesPage() {
  const { data: vehicles, isLoading } = useVehicles();
  const { mutate: setDefault } = useUpdateVehicle();
  const { mutate: deleteVehicle } = useDeleteVehicle();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Vehicle | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  function openCreate() {
    setEditTarget(undefined);
    setDialogOpen(true);
  }

  function openEdit(v: Vehicle) {
    setEditTarget(v);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Mes véhicules</h1>
        <Button onClick={openCreate}>Ajouter un véhicule</Button>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}

      {!isLoading && !vehicles?.length && (
        <div className="rounded-lg border border-dashed p-10 text-center space-y-4">
          <p className="text-muted-foreground text-sm">Vous n&apos;avez pas encore de véhicule enregistré.</p>
          <Button onClick={openCreate}>Ajouter mon premier véhicule</Button>
        </div>
      )}

      <div className="space-y-3">
        {vehicles?.map((v) => (
          <Card key={v.id} className={v.isDefault ? "border-primary/40" : ""}>
            <CardContent className="pt-4 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{v.brand} {v.model}</span>
                  {v.isDefault && <Badge variant="default">Par défaut</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  {[v.year, v.licensePlate ? v.licensePlate.toUpperCase() : null]
                    .filter(Boolean)
                    .join(" · ") || "Aucun détail renseigné"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!v.isDefault && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDefault({ id: v.id, brand: v.brand, model: v.model, year: v.year ?? null, licensePlate: v.licensePlate ?? null, isDefault: true })}
                  >
                    Définir par défaut
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => openEdit(v)}>
                  Modifier
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(v.id)}>
                  Supprimer
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <VehicleDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        vehicle={editTarget}
        isFirstVehicle={!vehicles?.length}
      />

      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce véhicule ?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget !== null) deleteVehicle(deleteTarget);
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
