<?php

namespace App\Scheduler\Handler;

use App\Enum\GiftCardStatus;
use App\Repository\GiftCardRepository;
use App\Scheduler\Message\ExpireGiftCardsMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ExpireGiftCardsHandler
{
    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public function __invoke(ExpireGiftCardsMessage $message): void
    {
        $cards = $this->giftCardRepository->findExpiredActive();

        foreach ($cards as $card) {
            $card->setStatus(GiftCardStatus::EXPIRED);
        }

        $this->entityManager->flush();
    }
}
