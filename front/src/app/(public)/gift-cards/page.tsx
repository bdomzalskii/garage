"use client";

import { useState, useMemo } from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { getStripe } from "@/lib/stripe";
import { usePurchaseGiftCard } from "@/hooks/useGiftCards";
import { useStripeCustomerSession } from "@/hooks/useStripeCustomerSession";
import { useAuthStore } from "@/stores/auth";
import { useMe } from "@/hooks/useMe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

const AMOUNTS = [25, 50, 75, 100, 150, 200];

function StripeForm({
  onCancel,
  giftCardIds,
}: {
  onCancel: () => void;
  giftCardIds: number[];
}) {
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
        return_url: `${window.location.origin}/gift-cards/confirmation?ids=${giftCardIds.join(",")}`,
      },
    });

    if (error) {
      setStripeError(error.message ?? "Erreur de paiement.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {stripeError && <p className="text-sm text-destructive">{stripeError}</p>}
      <div className="flex gap-3">
        <Button
          type="submit"
          disabled={!stripe || submitting}
          className="flex-1"
        >
          {submitting ? "Paiement en cours…" : "Confirmer le paiement"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Modifier
        </Button>
      </div>
    </form>
  );
}

export default function GiftCardsPage() {
  const { token } = useAuthStore();
  const { data: me } = useMe();

  const [amount, setAmount] = useState(50);
  const [quantity, setQuantity] = useState(1);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [isGift, setIsGift] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [scheduledSendAt, setScheduledSendAt] = useState("");

  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [giftCardIds, setGiftCardIds] = useState<number[]>([]);
  const { data: customerSessionClientSecret } = useStripeCustomerSession(!!clientSecret);

  const { mutate: purchase, isPending, error } = usePurchaseGiftCard();

  const [todayStr, maxDateStr] = useMemo(() => {
    const now = new Date();
    const max = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return [now.toISOString().split("T")[0], max.toISOString().split("T")[0]];
  }, []);

  const total = amount * quantity;

  const effectiveBuyerName = buyerName || (me ? `${me.firstName} ${me.lastName}` : "");
  const effectiveBuyerEmail = buyerEmail || me?.email || "";

  const isValid =
    amount >= 25 &&
    amount <= 500 &&
    amount % 25 === 0 &&
    quantity >= 1 &&
    total <= 500 &&
    effectiveBuyerName.trim() !== "" &&
    effectiveBuyerEmail.trim() !== "" &&
    (!isGift || (recipientName.trim() !== "" && recipientEmail.trim() !== ""));

  function handlePurchase() {
    if (!isValid) return;

    purchase(
      {
        amount,
        quantity,
        buyerName: effectiveBuyerName,
        buyerEmail: effectiveBuyerEmail,
        isGift,
        recipientName: isGift ? recipientName : undefined,
        recipientEmail: isGift ? recipientEmail : undefined,
        giftMessage: isGift ? giftMessage : undefined,
        scheduledSendAt: isGift && scheduledSendAt ? scheduledSendAt : undefined,
      },
      {
        onSuccess: (data) => {
          setClientSecret(data.stripeClientSecret);
          setGiftCardIds(data.giftCardIds);
        },
      }
    );
  }

  return (
    <div className="mx-auto max-w-xl py-8 px-4 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Cartes cadeaux</h1>
        <p className="text-muted-foreground">
          Offrez du temps au garage ! Utilisable pour les réservations et
          abonnements.
        </p>
      </div>

      {clientSecret ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Paiement —{" "}
              {total.toLocaleString("fr-FR", {
                style: "currency",
                currency: "EUR",
              })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Elements
              stripe={getStripe()}
              options={{
                clientSecret,
                ...(customerSessionClientSecret ? { customerSessionClientSecret } : {}),
                locale: "fr",
              }}
            >
              <StripeForm
                onCancel={() => setClientSecret(null)}
                giftCardIds={giftCardIds}
              />
            </Elements>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6 space-y-6">
            {/* Amount */}
            <div className="space-y-2">
              <Label>Montant par carte</Label>
              <div className="flex flex-wrap gap-2">
                {AMOUNTS.map((a) => (
                  <Button
                    key={a}
                    type="button"
                    variant={amount === a ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAmount(a)}
                  >
                    {a} €
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-sm text-muted-foreground whitespace-nowrap">
                  Autre montant :
                </Label>
                <Input
                  type="number"
                  min={25}
                  max={500}
                  step={25}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-28"
                />
                <span className="text-sm text-muted-foreground">€</span>
              </div>
            </div>

            {/* Quantity */}
            <div className="space-y-2">
              <Label>Quantité</Label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  −
                </Button>
                <span className="text-lg font-medium w-8 text-center">
                  {quantity}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuantity(quantity + 1)}
                  disabled={amount * (quantity + 1) > 500}
                >
                  +
                </Button>
              </div>
              {quantity > 1 && (
                <p className="text-sm text-muted-foreground">
                  {quantity} × {amount} € ={" "}
                  <span className="font-medium text-foreground">
                    {total.toLocaleString("fr-FR", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </span>
                </p>
              )}
            </div>

            {/* Buyer info */}
            {token && me ? (
              <p className="text-sm text-muted-foreground">
                Achat en tant que <span className="font-medium text-foreground">{effectiveBuyerName}</span> ({effectiveBuyerEmail})
              </p>
            ) : (
              <div className="space-y-3">
                <Label>Vos informations</Label>
                <Input
                  placeholder="Votre nom"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                />
                <Input
                  type="email"
                  placeholder="Votre email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                />
              </div>
            )}

            {/* Gift toggle */}
            <div className="flex items-center gap-2">
              <Checkbox
                id="is-gift"
                checked={isGift}
                onCheckedChange={(v) => setIsGift(v === true)}
              />
              <Label htmlFor="is-gift" className="cursor-pointer">
                C&apos;est un cadeau
              </Label>
            </div>

            {/* Gift details */}
            {isGift && (
              <div className="space-y-3 rounded-lg border p-4">
                <Label className="text-sm font-medium">Destinataire</Label>
                <Input
                  placeholder="Nom du destinataire"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
                <Input
                  type="email"
                  placeholder="Email du destinataire"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                />
                <div className="space-y-1">
                  <Label className="text-sm text-muted-foreground">
                    Message personnel (optionnel)
                  </Label>
                  <textarea
                    className="w-full rounded-md border bg-transparent px-3 py-2 text-sm min-h-[80px] resize-none"
                    maxLength={500}
                    placeholder="Un petit mot pour le destinataire…"
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm text-muted-foreground">
                    Date d&apos;envoi (optionnel, immédiat par défaut)
                  </Label>
                  <Input
                    type="date"
                    value={scheduledSendAt}
                    onChange={(e) => setScheduledSendAt(e.target.value)}
                    min={todayStr}
                    max={maxDateStr}
                  />
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <p className="text-sm text-destructive">
                {(
                  error as import("axios").AxiosError<{ message: string }>
                ).response?.data?.message ?? "Une erreur est survenue."}
              </p>
            )}

            {/* Total + Pay */}
            <div className="flex items-center justify-between pt-4 border-t">
              <p className="text-2xl font-bold">
                {total.toLocaleString("fr-FR", {
                  style: "currency",
                  currency: "EUR",
                })}
              </p>
              <Button onClick={handlePurchase} disabled={isPending || !isValid}>
                {isPending ? "Chargement…" : "Acheter"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
