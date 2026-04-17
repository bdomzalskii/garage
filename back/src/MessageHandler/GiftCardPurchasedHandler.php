<?php

namespace App\MessageHandler;

use App\Message\GiftCardPurchasedMessage;
use App\Repository\GiftCardRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class GiftCardPurchasedHandler
{
    public function __construct(
        private readonly GiftCardRepository $giftCardRepository,
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(GiftCardPurchasedMessage $message): void
    {
        $giftCard = $this->giftCardRepository->find($message->giftCardId);
        if (null === $giftCard) {
            return;
        }

        $email = (new TemplatedEmail())
            ->to($giftCard->getBuyerEmail())
            ->subject('Votre carte cadeau Monkey Garage')
            ->htmlTemplate('email/gift_card_purchased.html.twig')
            ->context(['giftCard' => $giftCard]);

        $this->mailer->send($email);
    }
}
