<?php

namespace App\Controller\Admin;

use App\Entity\GiftCard;
use App\Enum\GiftCardStatus;
use App\Message\GiftCardGiftMessage;
use App\Repository\GiftCardRepository;
use App\Service\GiftCardService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/gift-cards')]
class GiftCardController extends AbstractController
{
    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        private readonly GiftCardService $giftCardService,
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
    ) {
    }

    #[Route('', name: 'api_admin_gift_cards_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $page = max(1, (int) $request->query->get('page', 1));
        $limit = min(100, max(1, (int) $request->query->get('limit', 20)));

        $result = $this->giftCardRepository->findPaginated(
            page: $page,
            limit: $limit,
            status: $request->query->get('status'),
            search: $request->query->get('search'),
        );

        return $this->json([
            'items' => array_map(fn ($c) => $this->serialize($c), $result['items']),
            'total' => $result['total'],
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    #[Route('/{id}', name: 'api_admin_gift_cards_get', methods: ['GET'])]
    public function get(int $id): JsonResponse
    {
        $card = $this->giftCardRepository->find($id);
        if (null === $card) {
            return $this->json(['message' => 'Carte cadeau introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = $this->serialize($card);
        $data['usages'] = array_map(fn ($u) => [
            'id' => $u->getId(),
            'amount' => round($u->getAmountCents() / 100, 2),
            'type' => $u->getType(),
            'reservation' => $u->getReservation() ? ['id' => $u->getReservation()->getId()] : null,
            'subscription' => $u->getSubscription() ? ['id' => $u->getSubscription()->getId()] : null,
            'createdAt' => $u->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ], $card->getUsages()->toArray());

        return $this->json($data);
    }

    #[Route('', name: 'api_admin_gift_cards_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);
        $amount = $data['amount'] ?? null;

        if (null === $amount) {
            return $this->json(['message' => 'Le champ amount est obligatoire.'], Response::HTTP_BAD_REQUEST);
        }

        $amountCents = (int) round($amount * 100);

        if (!$this->giftCardService->isValidPurchaseAmount($amountCents)) {
            return $this->json(['message' => 'Le montant doit être un multiple de 25 €, entre 25 € et 500 €.'], Response::HTTP_BAD_REQUEST);
        }

        $card = new GiftCard();
        $card->setInitialAmountCents($amountCents);
        $card->setRemainingAmountCents($amountCents);
        $card->setStatus(GiftCardStatus::ACTIVE);
        $card->setCode($this->giftCardService->generateCode());
        $card->setExpiresAt((new \DateTimeImmutable())->modify('+1 year'));
        $card->setBuyerEmail('admin@monkey-garage.fr');
        $card->setBuyerName('Administration');

        if (!empty($data['recipientName'])) {
            $card->setRecipientName($data['recipientName']);
        }
        if (!empty($data['recipientEmail'])) {
            $card->setRecipientEmail($data['recipientEmail']);
            $card->setIsGift(true);
        }

        $this->entityManager->persist($card);
        $this->entityManager->flush();

        if ($card->isGift() && null !== $card->getRecipientEmail()) {
            $this->bus->dispatch(new GiftCardGiftMessage($card->getId()));
            $card->setGiftEmailSentAt(new \DateTimeImmutable());
            $this->entityManager->flush();
        }

        return $this->json($this->serialize($card), Response::HTTP_CREATED);
    }

    #[Route('/{id}/disable', name: 'api_admin_gift_cards_disable', methods: ['PATCH'])]
    public function disable(int $id): JsonResponse
    {
        $card = $this->giftCardRepository->find($id);
        if (null === $card) {
            return $this->json(['message' => 'Carte cadeau introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $card->setStatus(GiftCardStatus::DISABLED);
        $this->entityManager->flush();

        return $this->json($this->serialize($card));
    }

    #[Route('/{id}/enable', name: 'api_admin_gift_cards_enable', methods: ['PATCH'])]
    public function enable(int $id): JsonResponse
    {
        $card = $this->giftCardRepository->find($id);
        if (null === $card) {
            return $this->json(['message' => 'Carte cadeau introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if ($card->isExpired()) {
            return $this->json(['message' => 'Impossible de réactiver une carte expirée.'], Response::HTTP_CONFLICT);
        }

        $card->setStatus(GiftCardStatus::ACTIVE);
        $this->entityManager->flush();

        return $this->json($this->serialize($card));
    }

    /** @return array<string, mixed> */
    private function serialize(GiftCard $card): array
    {
        return [
            'id' => $card->getId(),
            'code' => $card->getCode(),
            'initialAmount' => round($card->getInitialAmountCents() / 100, 2),
            'remainingAmount' => round($card->getRemainingAmountCents() / 100, 2),
            'status' => $card->getStatus()->value,
            'buyerEmail' => $card->getBuyerEmail(),
            'buyerName' => $card->getBuyerName(),
            'buyerUser' => $card->getBuyerUser() ? [
                'id' => $card->getBuyerUser()->getId(),
                'email' => $card->getBuyerUser()->getEmail(),
                'firstName' => $card->getBuyerUser()->getFirstName(),
                'lastName' => $card->getBuyerUser()->getLastName(),
            ] : null,
            'isGift' => $card->isGift(),
            'recipientName' => $card->getRecipientName(),
            'recipientEmail' => $card->getRecipientEmail(),
            'giftMessage' => $card->getGiftMessage(),
            'scheduledSendAt' => $card->getScheduledSendAt()?->format(\DateTimeInterface::ATOM),
            'giftEmailSentAt' => $card->getGiftEmailSentAt()?->format(\DateTimeInterface::ATOM),
            'stripePaymentIntentId' => $card->getStripePaymentIntentId(),
            'expiresAt' => $card->getExpiresAt()?->format(\DateTimeInterface::ATOM),
            'purchasedAt' => $card->getPurchasedAt()->format(\DateTimeInterface::ATOM),
        ];
    }
}
