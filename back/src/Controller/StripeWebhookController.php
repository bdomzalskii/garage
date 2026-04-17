<?php

namespace App\Controller;

use App\Entity\Subscription;
use App\Entity\User;
use App\Enum\GiftCardStatus;
use App\Enum\ReservationStatus;
use App\Enum\SubscriptionCreatedBy;
use App\Message\GiftCardGiftMessage;
use App\Message\GiftCardPurchasedMessage;
use App\Message\ReservationConfirmedMessage;
use App\Message\ReservationModifiedMessage;
use App\Message\SubscriptionConfirmedMessage;
use App\Repository\GiftCardRepository;
use App\Repository\BridgeRepository;
use App\Repository\ReservationRepository;
use App\Repository\StripeEventRepository;
use App\Repository\UserRepository;
use App\Service\GiftCardService;
use App\Service\GarageScheduleService;
use App\Service\PricingService;
use App\Service\StripeService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

class StripeWebhookController extends AbstractController
{
    public function __construct(
        private readonly StripeService $stripeService,
        private readonly ReservationRepository $reservationRepository,
        private readonly BridgeRepository $bridgeRepository,
        private readonly UserRepository $userRepository,
        private readonly GiftCardRepository $giftCardRepository,
        private readonly GiftCardService $giftCardService,
        private readonly GarageScheduleService $scheduleService,
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
        private readonly PricingService $pricingService,
        private readonly LoggerInterface $logger,
        #[Autowire(service: 'limiter.stripe_webhook')]
        private readonly RateLimiterFactory $stripeWebhookLimiter,
        private readonly StripeEventRepository $stripeEventRepository,
    ) {
    }

    #[Route('/api/webhooks/stripe', name: 'api_webhooks_stripe', methods: ['POST'])]
    public function __invoke(Request $request): JsonResponse
    {
        $limiter = $this->stripeWebhookLimiter->create($request->getClientIp() ?? 'unknown');
        if (!$limiter->consume()->isAccepted()) {
            return $this->json(['message' => 'Too many requests.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $payload = $request->getContent();
        $signature = $request->headers->get('Stripe-Signature', '');

        try {
            $event = $this->stripeService->constructEvent($payload, $signature);
        } catch (\Stripe\Exception\SignatureVerificationException) {
            return $this->json(['message' => 'Invalid signature.'], Response::HTTP_BAD_REQUEST);
        }

        if ($this->stripeEventRepository->isProcessed($event->id)) {
            return $this->json(['status' => 'already_processed']);
        }

        $paymentIntent = $event->data->object;
        assert($paymentIntent instanceof \Stripe\PaymentIntent);

        match ($event->type) {
            'payment_intent.succeeded' => $this->handlePaymentSucceeded($paymentIntent),
            'payment_intent.payment_failed', 'payment_intent.canceled' => $this->handlePaymentFailed($paymentIntent),
            default => $this->logger->info('Unhandled Stripe event type', ['type' => $event->type]),
        };

        $this->stripeEventRepository->markProcessed($event->id, $event->type);

        return $this->json(['status' => 'ok']);
    }

    private function handlePaymentSucceeded(\Stripe\PaymentIntent $paymentIntent): void
    {
        $metadata = $paymentIntent->metadata->toArray();

        if (($metadata['type'] ?? null) === 'gift_card') {
            $this->handleGiftCardPayment($paymentIntent, $metadata);

            return;
        }

        if (($metadata['type'] ?? null) === 'subscription') {
            $this->handleSubscriptionPayment($paymentIntent, $metadata);

            return;
        }

        if (($metadata['type'] ?? null) === 'reservation_modification') {
            $this->handleReservationModification($paymentIntent, $metadata);

            return;
        }

        $reservation = $this->reservationRepository->findOneBy([
            'stripePaymentIntentId' => $paymentIntent->id,
        ]);

        if (null === $reservation || ReservationStatus::PENDING_PAYMENT !== $reservation->getStatus()) {
            return;
        }

        $reservation->setStatus(ReservationStatus::CONFIRMED);
        $reservation->setStripePaymentId($paymentIntent->latest_charge);
        $this->entityManager->flush();

        // Reverse gift card deductions if present in metadata (partial payment)
        // Not needed here — deductions stay; this is the success path.

        $this->bus->dispatch(new ReservationConfirmedMessage($reservation->getId()));
    }

    /** @param array<string, string> $metadata */
    private function handleGiftCardPayment(\Stripe\PaymentIntent $paymentIntent, array $metadata): void
    {
        $ids = array_map('intval', explode(',', $metadata['gift_card_ids'] ?? ''));
        $now = new \DateTimeImmutable();

        foreach ($ids as $gcId) {
            $giftCard = $this->giftCardRepository->find($gcId);
            if (null === $giftCard || GiftCardStatus::PENDING_PAYMENT !== $giftCard->getStatus()) {
                continue;
            }

            $giftCard->setStatus(GiftCardStatus::ACTIVE);
            $giftCard->setCode($this->giftCardService->generateCode());
            $giftCard->setExpiresAt($giftCard->getPurchasedAt()->modify('+1 year'));

            $this->bus->dispatch(new GiftCardPurchasedMessage($giftCard->getId()));

            if ($giftCard->isGift() && null === $giftCard->getScheduledSendAt()) {
                $this->bus->dispatch(new GiftCardGiftMessage($giftCard->getId()));
                $giftCard->setGiftEmailSentAt($now);
            }
        }

        $this->entityManager->flush();
    }

    /** @param array<string, string> $metadata */
    private function handleSubscriptionPayment(\Stripe\PaymentIntent $paymentIntent, array $metadata): void
    {
        $userId = (int) ($metadata['user_id'] ?? 0);
        /** @var User|null $user */
        $user = $this->userRepository->find($userId);
        if (null === $user) {
            return;
        }

        $expectedAmount = $this->pricingService->getSubscriptionPriceCents();
        if ($paymentIntent->amount !== $expectedAmount) {
            $this->logger->warning('Subscription payment amount mismatch', [
                'userId' => $userId,
                'expected' => $expectedAmount,
                'received' => $paymentIntent->amount,
            ]);

            return;
        }

        $now = new \DateTimeImmutable();

        $subscription = new Subscription();
        $subscription->setUser($user);
        $subscription->setStartedAt($now);
        $subscription->setExpiresAt($now->modify($this->pricingService->getSubscriptionDurationModifier()));
        $subscription->setPricePaid($paymentIntent->amount);
        $subscription->setStripePaymentId($paymentIntent->id);
        $subscription->setCreatedBy(SubscriptionCreatedBy::SELF);

        $this->entityManager->persist($subscription);
        $this->entityManager->flush();

        $this->bus->dispatch(new SubscriptionConfirmedMessage($subscription->getId()));
    }

    /** @param array<string, string> $metadata */
    private function handleReservationModification(\Stripe\PaymentIntent $paymentIntent, array $metadata): void
    {
        $reservationId = (int) ($metadata['reservation_id'] ?? 0);
        $reservation = $this->reservationRepository->find($reservationId);

        if (null === $reservation || ReservationStatus::CONFIRMED !== $reservation->getStatus()) {
            $this->logger->warning('Modification payment for invalid reservation', [
                'reservationId' => $reservationId,
                'paymentIntentId' => $paymentIntent->id,
            ]);

            return;
        }

        $newStart = new \DateTimeImmutable($metadata['new_start_datetime']);
        $newEnd = new \DateTimeImmutable($metadata['new_end_datetime']);
        $newBridgeId = (int) $metadata['new_bridge_id'];
        $newTotalPrice = (int) $metadata['new_total_price'];

        $newBridge = $this->bridgeRepository->find($newBridgeId);
        if (null === $newBridge) {
            $this->logger->error('Modification bridge not found, refunding', ['bridgeId' => $newBridgeId]);
            $this->stripeService->refund($paymentIntent->id);

            return;
        }

        // Verify slot is still available
        if ($this->reservationRepository->hasBridgeOverlappingReservation($newBridgeId, $newStart, $newEnd, $reservationId)) {
            $this->logger->warning('Modification slot taken, refunding', ['reservationId' => $reservationId]);
            $this->stripeService->refund($paymentIntent->id);

            return;
        }

        $priceDifference = $newTotalPrice - $reservation->getTotalPrice();

        $reservation->setStartDatetime($newStart);
        $reservation->setEndDatetime($newEnd);
        $reservation->setBridge($newBridge);
        $reservation->setTotalPrice($newTotalPrice);
        $reservation->setStripeAmountCents($reservation->getStripeAmountCents() + $priceDifference);
        $reservation->setReminderSentAt(null);

        $this->entityManager->flush();

        $this->bus->dispatch(new ReservationModifiedMessage($reservation->getId()));
    }

    private function handlePaymentFailed(\Stripe\PaymentIntent $paymentIntent): void
    {
        $metadata = $paymentIntent->metadata->toArray();

        // Gift card purchase failed — delete the pending cards
        if (($metadata['type'] ?? null) === 'gift_card') {
            $ids = array_map('intval', explode(',', $metadata['gift_card_ids'] ?? ''));
            foreach ($ids as $gcId) {
                $giftCard = $this->giftCardRepository->find($gcId);
                if (null !== $giftCard && GiftCardStatus::PENDING_PAYMENT === $giftCard->getStatus()) {
                    $this->entityManager->remove($giftCard);
                }
            }
            $this->entityManager->flush();

            return;
        }

        // Modification payment failed — reservation was not changed, nothing to revert
        if (($metadata['type'] ?? null) === 'reservation_modification') {
            return;
        }

        // Reverse gift card deductions if this was a partial payment
        if (!empty($metadata['gift_card_usage_ids'])) {
            $usageIds = array_map('intval', explode(',', $metadata['gift_card_usage_ids']));
            $this->giftCardService->reverseDeductions($usageIds);
        }

        $reservation = $this->reservationRepository->findOneBy([
            'stripePaymentIntentId' => $paymentIntent->id,
        ]);

        if (null === $reservation || ReservationStatus::PENDING_PAYMENT !== $reservation->getStatus()) {
            $this->entityManager->flush();

            return;
        }

        $reservation->setStatus(ReservationStatus::CANCELLED);
        $this->entityManager->flush();
    }
}
