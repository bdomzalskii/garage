<?php

namespace App\Service;

use App\Entity\User;
use Stripe\Customer;
use Stripe\PaymentIntent;
use Stripe\Refund;
use Stripe\Stripe;
use Stripe\Webhook;

class StripeService
{
    public function __construct(
        private readonly string $secretKey,
        private readonly string $webhookSecret,
    ) {
        Stripe::setApiKey($this->secretKey);
    }

    /**
     * Returns the Stripe Customer ID for the user, creating one if needed.
     * The caller is responsible for persisting the new ID on the User entity.
     */
    public function getOrCreateCustomer(User $user): string
    {
        if (null !== $user->getStripeCustomerId()) {
            return $user->getStripeCustomerId();
        }

        $customer = Customer::create([
            'email' => $user->getEmail(),
            'name' => $user->getFirstName().' '.$user->getLastName(),
            'metadata' => ['user_id' => (string) $user->getId()],
        ]);

        return $customer->id;
    }

    /**
     * Lists all saved payment methods for a Stripe customer.
     *
     * @return array<int, array<string, mixed>>
     */
    public function listPaymentMethods(string $customerId): array
    {
        $methods = \Stripe\PaymentMethod::all([
            'customer' => $customerId,
            'type' => 'card',
        ]);

        return array_map(function (\Stripe\PaymentMethod $pm): array {
            return [
                'id' => $pm->id,
                'brand' => $pm->card?->brand,
                'last4' => $pm->card?->last4,
                'expMonth' => $pm->card?->exp_month,
                'expYear' => $pm->card?->exp_year,
                'name' => $pm->billing_details?->name,
            ];
        }, $methods->data);
    }

    public function detachPaymentMethod(string $paymentMethodId): void
    {
        \Stripe\PaymentMethod::retrieve($paymentMethodId)->detach();
    }

    /**
     * Creates a short-lived CustomerSession (30 min) to allow the PaymentElement
     * to display saved payment methods for the given Stripe customer.
     */
    public function createCustomerSession(string $customerId): string
    {
        $session = \Stripe\CustomerSession::create([
            'customer' => $customerId,
            'components' => [
                'payment_element' => [
                    'enabled' => true,
                    'features' => [
                        'payment_method_save' => 'enabled',
                        'payment_method_redisplay' => 'enabled',
                        'payment_method_remove' => 'disabled',
                    ],
                ],
            ],
        ]);

        return $session->client_secret;
    }

    /**
     * Creates a PaymentIntent.
     *
     * @param array<string, string> $metadata
     *
     * @return array{id: string, clientSecret: string}
     */
    public function createPaymentIntent(int $amountCents, string $currency = 'eur', array $metadata = [], ?string $customerId = null): array
    {
        $params = [
            'amount' => $amountCents,
            'currency' => $currency,
            'metadata' => $metadata,
            'automatic_payment_methods' => ['enabled' => true],
        ];

        if (null !== $customerId) {
            $params['customer'] = $customerId;
            $params['setup_future_usage'] = 'on_session';
        }

        $intent = PaymentIntent::create($params);

        return [
            'id' => $intent->id,
            'clientSecret' => $intent->client_secret,
        ];
    }

    public function cancelPaymentIntent(string $paymentIntentId): void
    {
        PaymentIntent::retrieve($paymentIntentId)->cancel();
    }

    /**
     * Refunds a payment fully or partially.
     */
    public function refund(string $paymentIntentId, ?int $amountCents = null): Refund
    {
        $params = ['payment_intent' => $paymentIntentId];
        if (null !== $amountCents) {
            $params['amount'] = $amountCents;
        }

        return Refund::create($params, [
            'idempotency_key' => 'refund_'.$paymentIntentId.(null !== $amountCents ? '_'.$amountCents : ''),
        ]);
    }

    /**
     * Validates and parses a Stripe webhook event.
     *
     * @throws \Stripe\Exception\SignatureVerificationException
     */
    public function constructEvent(string $payload, string $signature): \Stripe\Event
    {
        return Webhook::constructEvent($payload, $signature, $this->webhookSecret);
    }
}
