import { z } from "zod";

export const purchaseGiftCardSchema = z
  .object({
    amount: z
      .number()
      .min(25, "Minimum 25 €")
      .max(500, "Maximum 500 €")
      .refine((v) => v % 25 === 0, "Le montant doit être un multiple de 25 €"),
    quantity: z.number().int().min(1, "Minimum 1").max(20, "Maximum 20"),
    buyerEmail: z.string().email("Email invalide"),
    buyerName: z.string().min(1, "Nom requis"),
    isGift: z.boolean(),
    recipientName: z.string().optional(),
    recipientEmail: z.string().email("Email invalide").optional().or(z.literal("")),
    giftMessage: z.string().max(500, "500 caractères maximum").optional(),
    scheduledSendAt: z.string().optional(),
  })
  .refine((d) => !d.isGift || (d.recipientName && d.recipientEmail), {
    message: "Nom et email du destinataire requis pour un cadeau",
    path: ["recipientEmail"],
  })
  .refine((d) => d.amount * d.quantity <= 500, {
    message: "Le total ne peut pas dépasser 500 €",
    path: ["quantity"],
  });

export type PurchaseGiftCardFormValues = z.infer<typeof purchaseGiftCardSchema>;
