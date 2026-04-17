<?php

namespace App\Controller\Me;

use App\Entity\User;
use App\Repository\GiftCardRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/me/gift-cards')]
class GiftCardController extends AbstractController
{
    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        #[Autowire(service: 'limiter.gift_card_redeem')]
        private readonly RateLimiterFactory $redeemLimiter,
    ) {
    }

    #[Route('', name: 'api_me_gift_cards_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $cards = $this->giftCardRepository->findByBuyerUser($user);

        return $this->json(array_map(fn ($c) => [
            'id' => $c->getId(),
            'code' => $c->getCode(),
            'initialAmount' => round($c->getInitialAmountCents() / 100, 2),
            'remainingAmount' => round($c->getRemainingAmountCents() / 100, 2),
            'status' => $c->getStatus()->value,
            'isGift' => $c->isGift(),
            'recipientName' => $c->getRecipientName(),
            'recipientEmail' => $c->getRecipientEmail(),
            'expiresAt' => $c->getExpiresAt()?->format(\DateTimeInterface::ATOM),
            'purchasedAt' => $c->getPurchasedAt()->format(\DateTimeInterface::ATOM),
        ], $cards));
    }

    #[Route('/validate', name: 'api_me_gift_cards_validate', methods: ['POST'])]
    public function validate(Request $request): JsonResponse
    {
        $limiter = $this->redeemLimiter->create($request->getClientIp() ?? 'unknown');
        if (!$limiter->consume()->isAccepted()) {
            return $this->json(['message' => 'Trop de tentatives. Réessayez dans 15 minutes.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $data = json_decode($request->getContent(), true);
        $code = $data['code'] ?? '';

        if ('' === $code) {
            return $this->json(['valid' => false, 'message' => 'Code requis.'], Response::HTTP_BAD_REQUEST);
        }

        $card = $this->giftCardRepository->findActiveByCode($code);

        if (null === $card) {
            return $this->json(['valid' => false]);
        }

        return $this->json([
            'valid' => true,
            'remainingAmount' => round($card->getRemainingAmountCents() / 100, 2),
            'code' => $card->getCode(),
        ]);
    }
}
