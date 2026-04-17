"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useGiftCardStatus } from "@/hooks/useGiftCards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const idsParam = searchParams.get("ids");
  const firstId = idsParam ? Number(idsParam.split(",")[0]) : null;

  const { data, isLoading } = useGiftCardStatus(firstId);

  if (!firstId) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        Aucune carte cadeau trouvée.
      </div>
    );
  }

  const isPending = isLoading || data?.status === "pending_payment";
  const isActive = data?.status === "active";

  return (
    <div className="mx-auto max-w-md py-12 px-4 space-y-6">
      {isPending ? (
        <div className="text-center space-y-2 text-muted-foreground">
          <p className="text-sm">Confirmation du paiement en cours…</p>
        </div>
      ) : isActive ? (
        <Card>
          <CardHeader className="text-center">
            <CardTitle>Carte cadeau activée !</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            <div className="rounded-lg bg-muted p-4">
              <p className="text-xs text-muted-foreground mb-1">Votre code</p>
              <p className="text-2xl font-mono font-bold tracking-wider">
                {data?.code}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              Le code a également été envoyé par email.
            </p>
            <div className="flex flex-col gap-2">
              <Link href="/gift-cards">
                <Button variant="outline" className="w-full">
                  Acheter une autre carte
                </Button>
              </Link>
              <Link href="/reservation">
                <Button className="w-full">Réserver maintenant</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">
            Le paiement a échoué ou a été annulé.
          </p>
          <Link href="/gift-cards">
            <Button>Réessayer</Button>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function GiftCardConfirmationPage() {
  return (
    <Suspense>
      <ConfirmationContent />
    </Suspense>
  );
}
