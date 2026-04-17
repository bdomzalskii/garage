<?php

namespace App\Service;

use App\Entity\GiftCard;
use App\Entity\GiftCardUsage;
use App\Entity\Reservation;
use App\Entity\Subscription;
use App\Enum\GiftCardStatus;
use App\Repository\GiftCardRepository;
use App\Repository\GiftCardUsageRepository;
use Doctrine\ORM\EntityManagerInterface;

class GiftCardService
{
    private const string CODE_CHARSET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    private const int CODE_SEGMENT_LENGTH = 4;
    private const int AMOUNT_STEP_CENTS = 2500;
    private const int MIN_AMOUNT_CENTS = 2500;
    private const int MAX_AMOUNT_CENTS = 50000;

    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        private readonly GiftCardUsageRepository $giftCardUsageRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public function generateCode(): string
    {
        $charsetLength = strlen(self::CODE_CHARSET);

        do {
            $seg1 = '';
            $seg2 = '';
            for ($i = 0; $i < self::CODE_SEGMENT_LENGTH; ++$i) {
                $seg1 .= self::CODE_CHARSET[random_int(0, $charsetLength - 1)];
                $seg2 .= self::CODE_CHARSET[random_int(0, $charsetLength - 1)];
            }
            $code = 'MONKEY-'.$seg1.'-'.$seg2;
        } while (!$this->giftCardRepository->isCodeUnique($code));

        return $code;
    }

    public function isValidPurchaseAmount(int $amountCents): bool
    {
        return $amountCents >= self::MIN_AMOUNT_CENTS
            && $amountCents <= self::MAX_AMOUNT_CENTS
            && 0 === $amountCents % self::AMOUNT_STEP_CENTS;
    }

    /**
     * @param string[] $codes
     *
     * @return array{deductions: list<array{giftCard: GiftCard, deductedCents: int}>, totalDeductedCents: int, errors: list<string>}
     */
    public function applyGiftCards(array $codes, int $totalAmountCents): array
    {
        $deductions = [];
        $errors = [];
        $remaining = $totalAmountCents;
        $usedCardIds = [];

        foreach ($codes as $code) {
            if ($remaining <= 0) {
                break;
            }

            $card = $this->giftCardRepository->findActiveByCode($code);
            if (null === $card) {
                $errors[] = sprintf('Carte cadeau "%s" invalide ou expirée.', $code);

                continue;
            }

            if (in_array($card->getId(), $usedCardIds, true)) {
                $errors[] = sprintf('Carte cadeau "%s" déjà utilisée dans cette commande.', $code);

                continue;
            }

            $deducted = min($card->getRemainingAmountCents(), $remaining);
            $deductions[] = ['giftCard' => $card, 'deductedCents' => $deducted];
            $remaining -= $deducted;
            $usedCardIds[] = $card->getId();
        }

        $totalDeducted = $totalAmountCents - $remaining;

        return [
            'deductions' => $deductions,
            'totalDeductedCents' => $totalDeducted,
            'errors' => $errors,
        ];
    }

    /** @param list<array{giftCard: GiftCard, deductedCents: int}> $deductions */
    public function deductBalances(array $deductions, ?Reservation $reservation = null, ?Subscription $subscription = null): void
    {
        foreach ($deductions as $deduction) {
            $card = $deduction['giftCard'];
            $amount = $deduction['deductedCents'];

            $card->setRemainingAmountCents($card->getRemainingAmountCents() - $amount);
            if (0 === $card->getRemainingAmountCents()) {
                $card->setStatus(GiftCardStatus::USED);
            }

            $usage = new GiftCardUsage();
            $usage->setGiftCard($card);
            $usage->setAmountCents($amount);
            $usage->setType('usage');
            $usage->setReservation($reservation);
            $usage->setSubscription($subscription);

            $this->entityManager->persist($usage);
        }
    }

    public function refundForReservation(Reservation $reservation): int
    {
        return $this->partialRefundForReservation($reservation, PHP_INT_MAX);
    }

    public function partialRefundForReservation(Reservation $reservation, int $maxAmountCents): int
    {
        $usages = $this->giftCardUsageRepository->findByReservation($reservation);

        // Net usage per card (accounts for prior partial refunds)
        /** @var array<int, int> $netByCard */
        $netByCard = [];
        /** @var array<int, GiftCard> $cardEntities */
        $cardEntities = [];
        foreach ($usages as $usage) {
            $cardId = $usage->getGiftCard()->getId();
            $netByCard[$cardId] = ($netByCard[$cardId] ?? 0) + $usage->getAmountCents();
            $cardEntities[$cardId] = $usage->getGiftCard();
        }

        $totalRefunded = 0;
        $remaining = $maxAmountCents;

        foreach ($netByCard as $cardId => $netAmount) {
            if ($remaining <= 0 || $netAmount <= 0) {
                continue;
            }

            $refundForCard = min($netAmount, $remaining);
            $card = $cardEntities[$cardId];
            $card->setRemainingAmountCents($card->getRemainingAmountCents() + $refundForCard);

            if (GiftCardStatus::USED === $card->getStatus()) {
                $card->setStatus(GiftCardStatus::ACTIVE);
            }

            $refundUsage = new GiftCardUsage();
            $refundUsage->setGiftCard($card);
            $refundUsage->setAmountCents(-$refundForCard);
            $refundUsage->setType('refund');
            $refundUsage->setReservation($reservation);

            $this->entityManager->persist($refundUsage);
            $totalRefunded += $refundForCard;
            $remaining -= $refundForCard;
        }

        return $totalRefunded;
    }

    /**
     * Reverse gift card deductions by usage IDs (used when Stripe payment fails).
     *
     * @param int[] $usageIds
     */
    public function reverseDeductions(array $usageIds): void
    {
        foreach ($usageIds as $usageId) {
            $usage = $this->giftCardUsageRepository->find($usageId);
            if (null === $usage || $usage->getAmountCents() <= 0) {
                continue;
            }

            $card = $usage->getGiftCard();
            $card->setRemainingAmountCents($card->getRemainingAmountCents() + $usage->getAmountCents());

            if (GiftCardStatus::USED === $card->getStatus()) {
                $card->setStatus(GiftCardStatus::ACTIVE);
            }

            $refundUsage = new GiftCardUsage();
            $refundUsage->setGiftCard($card);
            $refundUsage->setAmountCents(-$usage->getAmountCents());
            $refundUsage->setType('refund');
            $refundUsage->setReservation($usage->getReservation());
            $refundUsage->setSubscription($usage->getSubscription());

            $this->entityManager->persist($refundUsage);
        }
    }
}
