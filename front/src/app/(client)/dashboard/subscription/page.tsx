"use client";

import { useState, useRef, Suspense } from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { Subscription } from "@/types/api";
import { useInitSubscription } from "@/hooks/useSubscription";
import { useValidateGiftCard } from "@/hooks/useGiftCards";
import { useStripeCustomerSession } from "@/hooks/useStripeCustomerSession";
import { usePricing } from "@/hooks/usePricing";
import { getStripe } from "@/lib/stripe";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function SubscribeForm({ onCancel, onSuccess, priceLabel }: { onCancel: () => void; onSuccess: () => void; priceLabel: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setStripeError(null);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/dashboard/subscription?payment=success`,
      },
      redirect: "if_required",
    });

    if (error) {
      setStripeError(error.message ?? "Erreur de paiement.");
      setSubmitting(false);
    } else {
      onSuccess();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {stripeError && (
        <p className="text-sm text-destructive">{stripeError}</p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={!stripe || submitting} className="flex-1">
          {submitting ? "Paiement en cours…" : `Payer ${priceLabel}`}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function SubscriptionContent() {
  const searchParams = useSearchParams();
  const paymentSuccess = searchParams.get("payment") === "success";
  const { data: pricing } = usePricing();

  const [awaitingPayment, setAwaitingPayment] = useState(false);
  const pollingStartRef = useRef(0);
  const [pollingTimedOut, setPollingTimedOut] = useState(false);

  const { data: subscription, isLoading } = useQuery({
    queryKey: ["me", "subscription"],
    queryFn: () => api.get<Subscription>("/api/me/subscription").then((r) => r.data),
    refetchInterval: (query) => {
      if (!paymentSuccess && !awaitingPayment) return false;
      if (query.state.data?.subscribed) return false;
      if (pollingStartRef.current === 0) pollingStartRef.current = Date.now();
      if (Date.now() - pollingStartRef.current > 30_000) {
        setPollingTimedOut(true);
        return false;
      }
      return 2000;
    },
  });

  const { mutate: initSubscription, isPending } = useInitSubscription();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const { data: customerSessionClientSecret } = useStripeCustomerSession(!!clientSecret);

  // Gift card state
  const [giftCardInput, setGiftCardInput] = useState("");
  const [appliedCards, setAppliedCards] = useState<{ code: string; amount: number }[]>([]);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  const { mutate: validateGiftCard, isPending: isValidating } = useValidateGiftCard();

  const subscriptionPrice = pricing?.subscriptionPrice ?? 50;
  const giftCardTotal = appliedCards.reduce((sum, c) => sum + c.amount, 0);
  const remainingToPay = Math.max(0, subscriptionPrice - giftCardTotal);

  function handleApplyGiftCard() {
    const code = giftCardInput.trim().toUpperCase();
    if (!code) return;
    if (appliedCards.some((c) => c.code === code)) {
      setGiftCardError("Cette carte est déjà appliquée.");
      return;
    }
    setGiftCardError(null);
    validateGiftCard(code, {
      onSuccess: (result) => {
        if (!result.valid || !result.remainingAmount) {
          setGiftCardError("Carte invalide, expirée ou sans solde.");
          return;
        }
        setAppliedCards((prev) => [...prev, { code: result.code ?? code, amount: result.remainingAmount! }]);
        setGiftCardInput("");
      },
      onError: () => setGiftCardError("Erreur lors de la validation."),
    });
  }

  const isActive = subscription?.subscribed === true;
  const pendingConfirmation = (paymentSuccess || awaitingPayment) && !isActive;

  function handleSubscribe() {
    const giftCardCodes = appliedCards.map((c) => c.code);
    initSubscription(
      giftCardCodes.length > 0 ? { giftCardCodes } : undefined,
      {
        onSuccess: (data) => {
          if (data.stripeClientSecret) {
            setClientSecret(data.stripeClientSecret);
          } else {
            setAwaitingPayment(true);
          }
        },
      }
    );
  }

  if (pendingConfirmation && !isActive) {
    if (pollingTimedOut) {
      return (
        <div className="flex items-center justify-center min-h-[40vh] text-center">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              La confirmation prend plus de temps que prévu.
              Votre abonnement sera activé dès réception du paiement.
            </p>
            <Button variant="outline" onClick={() => window.location.reload()}>
              Rafraîchir
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center min-h-[40vh] text-muted-foreground text-sm">
        Confirmation du paiement en cours…
      </div>
    );
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-2xl font-semibold">Abonnement</h1>

      {paymentSuccess && !isActive && (
        <p className="text-sm text-muted-foreground">
          Paiement reçu — confirmation en cours…
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Statut</CardTitle>
          <CardDescription>
            L&apos;abonnement annuel donne accès au tarif réduit de {pricing?.hourlyRateSubscriber ?? "–"} €/h (au lieu de {pricing?.hourlyRateNormal ?? "–"} €/h).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isActive ? (
            <div className="space-y-2">
              <Badge variant="default">Actif</Badge>
              <p className="text-sm text-muted-foreground">
                Valable jusqu&apos;au{" "}
                <span className="font-medium text-foreground">
                  {new Date(subscription!.expiresAt!).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                Votre tarif préférentiel : <span className="font-medium text-foreground">{pricing?.hourlyRateSubscriber ?? "–"} €/h</span>
              </p>
            </div>
          ) : clientSecret ? (
            <Elements
              stripe={getStripe()}
              options={{
                clientSecret,
                ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
                locale: "fr",
              }}
            >
              <SubscribeForm
                onCancel={() => setClientSecret(null)}
                onSuccess={() => { setClientSecret(null); setAwaitingPayment(true); }}
                priceLabel={pricing ? `${pricing.subscriptionPrice} €` : "–"}
              />
            </Elements>
          ) : (
            <div className="space-y-4">
              {subscription?.expiresAt && !subscription.subscribed && (
                <div className="space-y-1">
                  <Badge variant="secondary">Expiré</Badge>
                  <p className="text-sm text-muted-foreground">
                    Votre abonnement a expiré le{" "}
                    {new Date(subscription.expiresAt).toLocaleDateString("fr-FR")}.
                  </p>
                </div>
              )}

              <div className="rounded-lg border p-4 space-y-2">
                <p className="font-medium">Abonnement annuel</p>
                <p className="text-2xl font-bold">{pricing?.subscriptionPrice ?? "–"} €<span className="text-base font-normal text-muted-foreground">/an</span></p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>✓ Tarif réduit {pricing?.hourlyRateSubscriber ?? "–"} €/h</li>
                  <li>✓ Valable {pricing ? Math.round(pricing.subscriptionDurationDays / 30) : "–"} mois</li>
                </ul>
              </div>

              {/* Gift card section */}
              <div className="space-y-3 pt-2 border-t">
                <p className="text-sm font-medium">Carte cadeau</p>
                <div className="flex gap-2">
                  <Input
                    placeholder="MONKEY-XXXX-XXXX"
                    value={giftCardInput}
                    onChange={(e) => setGiftCardInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyGiftCard()}
                    className="flex-1 font-mono text-xs uppercase"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleApplyGiftCard}
                    disabled={isValidating || !giftCardInput.trim()}
                  >
                    {isValidating ? "…" : "Appliquer"}
                  </Button>
                </div>
                {giftCardError && (
                  <p className="text-xs text-destructive">{giftCardError}</p>
                )}
                {appliedCards.length > 0 && (
                  <div className="space-y-1">
                    {appliedCards.map((card) => (
                      <div
                        key={card.code}
                        className="flex items-center justify-between text-sm bg-muted/50 rounded px-3 py-1.5"
                      >
                        <span className="font-mono text-xs">{card.code}</span>
                        <button
                          type="button"
                          onClick={() => setAppliedCards((prev) => prev.filter((c) => c.code !== card.code))}
                          className="text-xs text-muted-foreground hover:text-destructive"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="flex justify-between text-sm pt-1">
                      <span className="text-muted-foreground">Reste à payer</span>
                      <span className="font-semibold">
                        {remainingToPay.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <Button onClick={handleSubscribe} disabled={isPending}>
                {isPending
                  ? "Chargement…"
                  : remainingToPay === 0 && appliedCards.length > 0
                    ? "Souscrire (carte cadeau)"
                    : "Souscrire maintenant"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SubscriptionPage() {
  return (
    <Suspense>
      <SubscriptionContent />
    </Suspense>
  );
}
