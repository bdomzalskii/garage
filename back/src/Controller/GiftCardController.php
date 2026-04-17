<?php

namespace App\Controller;

use App\Entity\GiftCard;
use App\Entity\User;
use App\Repository\GiftCardRepository;
use App\Service\GiftCardService;
use App\Service\StripeService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

class GiftCardController extends AbstractController
{
    private const int MAX_QUANTITY = 20;
    private const int MAX_TOTAL_CENTS = 50000;

    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly GiftCardRepository $giftCardRepository,
        private readonly GiftCardService $giftCardService,
        private readonly StripeService $stripeService,
        #[Autowire(service: 'limiter.gift_card_purchase')]
        private readonly RateLimiterFactory $purchaseLimiter,
    ) {
    }

    #[Route('/api/gift-cards/purchase', name: 'api_gift_cards_purchase', methods: ['POST'])]
    public function purchase(Request $request): JsonResponse
    {
        $limiter = $this->purchaseLimiter->create($request->getClientIp() ?? 'unknown');
        if (!$limiter->consume()->isAccepted()) {
            return $this->json(['message' => 'Trop de tentatives. Réessayez plus tard.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $data = json_decode($request->getContent(), true);

        $amount = $data['amount'] ?? null;
        $quantity = (int) ($data['quantity'] ?? 1);
        $buyerEmail = $data['buyerEmail'] ?? null;
        $buyerName = $data['buyerName'] ?? null;
        $isGift = (bool) ($data['isGift'] ?? false);

        if (null === $amount || null === $buyerEmail || null === $buyerName) {
            return $this->json(['message' => 'Les champs amount, buyerEmail et buyerName sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $amountCents = (int) round($amount * 100);

        if (!$this->giftCardService->isValidPurchaseAmount($amountCents)) {
            return $this->json(['message' => 'Le montant doit être un multiple de 25 €, entre 25 € et 500 €.'], Response::HTTP_BAD_REQUEST);
        }

        if ($quantity < 1 || $quantity > self::MAX_QUANTITY) {
            return $this->json(['message' => 'La quantité doit être entre 1 et 20.'], Response::HTTP_BAD_REQUEST);
        }

        $totalCents = $amountCents * $quantity;
        if ($totalCents > self::MAX_TOTAL_CENTS) {
            return $this->json(['message' => 'Le total ne peut pas dépasser 500 €.'], Response::HTTP_BAD_REQUEST);
        }

        if ($isGift) {
            if (empty($data['recipientName']) || empty($data['recipientEmail'])) {
                return $this->json(['message' => 'Le nom et l\'email du destinataire sont obligatoires pour un cadeau.'], Response::HTTP_BAD_REQUEST);
            }

            if (!empty($data['scheduledSendAt'])) {
                try {
                    $scheduledSendAt = new \DateTimeImmutable($data['scheduledSendAt']);
                } catch (\Exception) {
                    return $this->json(['message' => 'Date d\'envoi invalide.'], Response::HTTP_BAD_REQUEST);
                }
                $now = new \DateTimeImmutable();
                $maxDate = $now->modify('+30 days');
                if ($scheduledSendAt < $now || $scheduledSendAt > $maxDate) {
                    return $this->json(['message' => 'La date d\'envoi doit être entre aujourd\'hui et dans 30 jours.'], Response::HTTP_BAD_REQUEST);
                }
            }
        }

        /** @var User|null $user */
        $user = $this->getUser();

        $giftCardIds = [];
        for ($i = 0; $i < $quantity; ++$i) {
            $giftCard = new GiftCard();
            $giftCard->setInitialAmountCents($amountCents);
            $giftCard->setRemainingAmountCents($amountCents);
            $giftCard->setBuyerEmail($buyerEmail);
            $giftCard->setBuyerName($buyerName);
            $giftCard->setBuyerUser($user);
            $giftCard->setIsGift($isGift);

            if ($isGift) {
                $giftCard->setRecipientName($data['recipientName']);
                $giftCard->setRecipientEmail($data['recipientEmail']);
                $giftCard->setGiftMessage($data['giftMessage'] ?? null);
                $giftCard->setScheduledSendAt(isset($scheduledSendAt) ? $scheduledSendAt : null);
            }

            $this->entityManager->persist($giftCard);
            $this->entityManager->flush();
            $giftCardIds[] = $giftCard->getId();
        }

        $customerId = null;
        $user = $this->getUser();
        if ($user instanceof User) {
            $customerId = $this->stripeService->getOrCreateCustomer($user);
            if (null === $user->getStripeCustomerId()) {
                $user->setStripeCustomerId($customerId);
                $this->entityManager->flush();
            }
        }

        $paymentIntent = $this->stripeService->createPaymentIntent($totalCents, 'eur', [
            'type' => 'gift_card',
            'gift_card_ids' => implode(',', $giftCardIds),
        ], $customerId);

        foreach ($giftCardIds as $gcId) {
            $gc = $this->giftCardRepository->find($gcId);
            if (null !== $gc) {
                $gc->setStripePaymentIntentId($paymentIntent['id']);
            }
        }
        $this->entityManager->flush();

        return $this->json([
            'stripeClientSecret' => $paymentIntent['clientSecret'],
            'totalAmount' => round($totalCents / 100, 2),
            'giftCardIds' => $giftCardIds,
        ], Response::HTTP_CREATED);
    }

    #[Route('/api/gift-cards/{id}/status', name: 'api_gift_cards_status', methods: ['GET'])]
    public function status(int $id): JsonResponse
    {
        $giftCard = $this->giftCardRepository->find($id);
        if (null === $giftCard) {
            return $this->json(['message' => 'Carte cadeau introuvable.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json([
            'id' => $giftCard->getId(),
            'status' => $giftCard->getStatus()->value,
            'code' => $giftCard->getCode(),
        ]);
    }
}
