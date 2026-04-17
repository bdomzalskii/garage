import { z } from "zod";

export const vehicleSchema = z.object({
  brand: z.string().min(1, "Marque requise"),
  model: z.string().min(1, "Modèle requis"),
  year: z.preprocess(
    (v) => (v === "" || v == null ? null : Number(v)),
    z.number().int().min(1900, "Année invalide").max(new Date().getFullYear(), "Année invalide").nullable()
  ).optional(),
  licensePlate: z.string().max(20).nullable().optional(),
  isDefault: z.boolean().default(false),
});

export type VehicleFormValues = z.infer<typeof vehicleSchema>;
