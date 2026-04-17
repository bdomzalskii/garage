"use client";

import { useMyPayments } from "@/hooks/useMe";
import { Badge } from "@/components/ui/badge";

export default function PaymentsPage() {
  const { data: payments, isLoading } = useMyPayments();

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold">Historique de paiement</h1>

      {isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}

      {!isLoading && !payments?.length && (
        <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-8 text-center">
          Aucun paiement enregistré.
        </p>
      )}

      {payments && payments.length > 0 && (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Date</th>
                <th className="text-left px-4 py-2 font-medium">Description</th>
                <th className="text-left px-4 py-2 font-medium">Type</th>
                <th className="text-right px-4 py-2 font-medium">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {payments.map((p) => (
                <tr key={`${p.type}-${p.id}`} className="hover:bg-muted/30">
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(p.date).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3">{p.label}</td>
                  <td className="px-4 py-3">
                    <Badge variant={p.type === "subscription" ? "default" : "secondary"}>
                      {p.type === "subscription" ? "Abonnement" : "Réservation"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {p.amount.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
