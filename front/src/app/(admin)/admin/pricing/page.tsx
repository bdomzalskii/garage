"use client";

import { useState } from "react";
import { useAdminPricing, useUpdatePricing } from "@/hooks/useAdminPricing";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function PricingForm({ initial }: {
  initial: { hourlyRateNormal: number; hourlyRateSubscriber: number; subscriptionPriceCents: number; subscriptionDurationDays: number };
}) {
  const { mutate: update, isPending } = useUpdatePricing();

  const [rateNormal, setRateNormal] = useState(String(initial.hourlyRateNormal));
  const [rateSubscriber, setRateSubscriber] = useState(String(initial.hourlyRateSubscriber));
  const [subPrice, setSubPrice] = useState(String(initial.subscriptionPriceCents / 100));
  const [subDays, setSubDays] = useState(String(initial.subscriptionDurationDays));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    update({
      hourlyRateNormal: Number(rateNormal),
      hourlyRateSubscriber: Number(rateSubscriber),
      subscriptionPriceCents: Math.round(Number(subPrice) * 100),
      subscriptionDurationDays: Number(subDays),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Tarif normal (euros/h)</Label>
          <Input type="number" min={1} value={rateNormal} onChange={(e) => setRateNormal(e.target.value)} required />
        </div>
        <div className="space-y-1">
          <Label>Tarif abonné (euros/h)</Label>
          <Input type="number" min={1} value={rateSubscriber} onChange={(e) => setRateSubscriber(e.target.value)} required />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Prix abonnement (euros)</Label>
          <Input type="number" min={1} step="0.01" value={subPrice} onChange={(e) => setSubPrice(e.target.value)} required />
        </div>
        <div className="space-y-1">
          <Label>Durée abonnement (jours)</Label>
          <Input type="number" min={1} value={subDays} onChange={(e) => setSubDays(e.target.value)} required />
        </div>
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}

export default function AdminPricingPage() {
  const { data: pricing, isLoading } = useAdminPricing();

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-2xl font-semibold">Gestion des tarifs</h1>

      {pricing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tarifs actuels</CardTitle>
          </CardHeader>
          <CardContent>
            <PricingForm
              key={JSON.stringify(pricing)}
              initial={pricing}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
