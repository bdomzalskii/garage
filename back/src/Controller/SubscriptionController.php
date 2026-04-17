<?php

namespace App\Controller;

use App\Entity\Subscription;
use App\Entity\User;
use App\Enum\SubscriptionCreatedBy;
use App\Message\SubscriptionConfirmedMessage;
use App\Service\GiftCardService;
use App\Service\PricingService;
use App\Service\StripeService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;

class SubscriptionController extends AbstractController
{
    public function __construct(
        private readonly StripeService $stripeService,
        private readonly PricingService $pricingService,
        private readonly GiftCardService $giftCardService,
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
    ) {
    }

    #[Route('/api/subscriptions', name: 'api_subscriptions_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        if ($user->isSubscribed()) {
            return $this->json(['message' => 'Vous avez déjà un abonnement actif.'], Response::HTTP_CONFLICT);
        }

        $data = json_decode($request->getContent(), true) ?? [];
        $priceCents = $this->pricingService->getSubscriptionPriceCents();

        $giftCardCodes = $data['giftCardCodes'] ?? [];
        $giftCardResult = null;
        if (!empty($giftCardCodes) && is_array($giftCardCodes)) {
            $giftCardResult = $this->giftCardService->applyGiftCards($giftCardCodes, $priceCents);
            if (!empty($giftCardResult['errors'])) {
                return $this->json(['message' => implode(' ', $giftCardResult['errors'])], Response::HTTP_BAD_REQUEST);
            }
        }

        $giftCardTotal = $giftCardResult ? $giftCardResult['totalDeductedCents'] : 0;
        $stripeAmount = $priceCents - $giftCardTotal;

        // Fully covered by gift cards — create subscription immediately
        if (0 === $stripeAmount) {
            $now = new \DateTimeImmutable();

            $subscription = new Subscription();
            $subscription->setUser($user);
            $subscription->setStartedAt($now);
            $subscription->setExpiresAt($now->modify($this->pricingService->getSubscriptionDurationModifier()));
            $subscription->setPricePaid($priceCents);
            $subscription->setCreatedBy(SubscriptionCreatedBy::SELF);

            $this->entityManager->persist($subscription);

            $this->giftCardService->deductBalances($giftCardResult['deductions'], null, $subscription);
            $this->entityManager->flush();

            $this->bus->dispatch(new SubscriptionConfirmedMessage($subscription->getId()));

            return $this->json([
                'stripeClientSecret' => null,
                'amount' => round($priceCents / 100, 2),
                'giftCardAmount' => round($giftCardTotal / 100, 2),
                'stripeAmount' => 0,
            ], Response::HTTP_CREATED);
        }

        // Partial or no gift card — deduct first, then Stripe for remainder
        if (null !== $giftCardResult && !empty($giftCardResult['deductions'])) {
            $this->giftCardService->deductBalances($giftCardResult['deductions']);
            $this->entityManager->flush();
        }

        $customerId = $this->stripeService->getOrCreateCustomer($user);
        if (null === $user->getStripeCustomerId()) {
            $user->setStripeCustomerId($customerId);
            $this->entityManager->flush();
        }

        $metadata = [
            'user_id' => (string) $user->getId(),
            'type' => 'subscription',
        ];

        $paymentIntent = $this->stripeService->createPaymentIntent($stripeAmount, 'eur', $metadata, $customerId);

        return $this->json([
            'stripeClientSecret' => $paymentIntent['clientSecret'],
            'amount' => round($priceCents / 100, 2),
            'giftCardAmount' => round($giftCardTotal / 100, 2),
            'stripeAmount' => round($stripeAmount / 100, 2),
        ], Response::HTTP_CREATED);
    }
}
