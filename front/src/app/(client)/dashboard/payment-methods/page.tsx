"use client";

import { useState } from "react";
import { usePaymentMethods, useDeletePaymentMethod } from "@/hooks/usePaymentMethods";
import { Button } from "@/components/ui/button";

const BRAND_LABELS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
  jcb: "JCB",
  unionpay: "UnionPay",
  diners: "Diners Club",
};

function cardBrandLabel(brand: string): string {
  return BRAND_LABELS[brand.toLowerCase()] ?? brand;
}

export default function PaymentMethodsPage() {
  const { data: methods, isLoading } = usePaymentMethods();
  const { mutate: deleteMethod, isPending: isDeleting } = useDeletePaymentMethod();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleDelete(id: string) {
    setDeletingId(id);
    deleteMethod(id, {
      onSettled: () => setDeletingId(null),
    });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Moyens de paiement</h1>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !methods?.length ? (
        <div className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
          Aucun moyen de paiement enregistré.
          <p className="mt-1">Vos cartes sont sauvegardées automatiquement lors d&apos;un paiement.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {methods.map((pm) => (
            <li
              key={pm.id}
              className="flex items-center justify-between rounded-lg border p-4"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium">
                  {cardBrandLabel(pm.brand)} •••• {pm.last4}
                </p>
                <p className="text-xs text-muted-foreground">
                  Expire {pm.expMonth.toString().padStart(2, "0")}/{pm.expYear}
                  {pm.name ? ` · ${pm.name}` : ""}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDelete(pm.id)}
                disabled={isDeleting && deletingId === pm.id}
              >
                {isDeleting && deletingId === pm.id ? "…" : "Supprimer"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
