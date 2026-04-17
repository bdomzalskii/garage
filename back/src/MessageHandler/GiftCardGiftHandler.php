<?php

namespace App\MessageHandler;

use App\Message\GiftCardGiftMessage;
use App\Repository\GiftCardRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class GiftCardGiftHandler
{
    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(GiftCardGiftMessage $message): void
    {
        $giftCard = $this->giftCardRepository->find($message->giftCardId);
        if (null === $giftCard || null === $giftCard->getRecipientEmail()) {
            return;
        }

        $email = (new TemplatedEmail())
            ->to($giftCard->getRecipientEmail())
            ->subject('Vous avez reçu une carte cadeau Monkey Garage !')
            ->htmlTemplate('email/gift_card_gift.html.twig')
            ->context(['giftCard' => $giftCard]);

        $this->mailer->send($email);
    }
}
