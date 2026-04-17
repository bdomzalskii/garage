<?php

namespace App\Scheduler\Handler;

use App\Message\GiftCardGiftMessage;
use App\Repository\GiftCardRepository;
use App\Scheduler\Message\SendGiftCardEmailsMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Messenger\MessageBusInterface;

#[AsMessageHandler]
final class SendGiftCardEmailsHandler
{
    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function __invoke(SendGiftCardEmailsMessage $message): void
    {
        $cards = $this->giftCardRepository->findPendingGiftEmails();
        $now = new \DateTimeImmutable();

        foreach ($cards as $card) {
            $this->bus->dispatch(new GiftCardGiftMessage($card->getId()));
            $card->setGiftEmailSentAt($now);
        }

        $this->entityManager->flush();
    }
}
