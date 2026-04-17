"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Bridge } from "@/types/api";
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

const bridgeSchema = z.object({
  name: z.string().min(1, "Nom requis"),
  type: z.enum(["2_columns", "4_columns"]),
});

type BridgeFormValues = z.infer<typeof bridgeSchema>;

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: BridgeFormValues) => void;
  isPending: boolean;
  defaultValues?: Partial<Bridge>;
}

export default function BridgeDialog({
  open,
  onClose,
  onSubmit,
  isPending,
  defaultValues,
}: Props) {
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<BridgeFormValues>({ resolver: zodResolver(bridgeSchema) });

  useEffect(() => {
    if (open) {
      reset({
        name: defaultValues?.name ?? "",
        type: defaultValues?.type ?? "2_columns",
      });
    }
  }, [open, defaultValues, reset]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{defaultValues ? "Modifier le pont" : "Nouveau pont"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="name">Nom</Label>
            <Input id="name" {...register("name")} />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label>Type</Label>
            <Select
              defaultValue={defaultValues?.type ?? "2_columns"}
              onValueChange={(v) =>
                setValue("type", v as "2_columns" | "4_columns")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2_columns">2 colonnes</SelectItem>
                <SelectItem value="4_columns">4 colonnes</SelectItem>
              </SelectContent>
            </Select>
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
    </Dialog>
  );
}
