"use client";

import { useMyGiftCards } from "@/hooks/useGiftCards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  used: "Utilisée",
  expired: "Expirée",
  disabled: "Désactivée",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  used: "secondary",
  expired: "destructive",
  disabled: "outline",
};

export default function MyGiftCardsPage() {
  const { data: cards, isLoading } = useMyGiftCards();

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Mes cartes cadeaux</h1>
        <Link href="/gift-cards">
          <Button size="sm">Acheter une carte</Button>
        </Link>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}

      {!isLoading && !cards?.length && (
        <div className="rounded-lg border border-dashed p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            Vous n&apos;avez pas encore de carte cadeau.
          </p>
          <Link href="/gift-cards">
            <Button variant="outline">Acheter une carte cadeau</Button>
          </Link>
        </div>
      )}

      {cards && cards.length > 0 && (
        <div className="space-y-3">
          {cards.map((card) => (
            <div
              key={card.id}
              className="rounded-lg border p-4 flex items-center justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-mono font-medium tracking-wider">
                    {card.code}
                  </p>
                  <Badge variant={STATUS_VARIANTS[card.status] ?? "outline"}>
                    {STATUS_LABELS[card.status] ?? card.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Solde :{" "}
                  <span className="font-medium text-foreground">
                    {card.remainingAmount.toLocaleString("fr-FR", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </span>{" "}
                  / {card.initialAmount.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                </p>
                {card.expiresAt && (
                  <p className="text-xs text-muted-foreground">
                    Expire le{" "}
                    {new Date(card.expiresAt).toLocaleDateString("fr-FR")}
                  </p>
                )}
                {card.isGift && card.recipientName && (
                  <p className="text-xs text-muted-foreground">
                    Offerte à {card.recipientName}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
