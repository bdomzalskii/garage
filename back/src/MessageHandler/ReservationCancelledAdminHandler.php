<?php

namespace App\MessageHandler;

use App\Message\ReservationCancelledAdminMessage;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ReservationCancelledAdminHandler
{
    public function __construct(
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(ReservationCancelledAdminMessage $message): void
    {
        $email = (new TemplatedEmail())
            ->to($message->userEmail)
            ->subject('Annulation de votre réservation')
            ->htmlTemplate('email/reservation_cancelled_admin.html.twig')
            ->context([
                'userFirstName' => $message->userFirstName,
                'bridgeName' => $message->bridgeName,
                'startDatetime' => new \DateTimeImmutable($message->startDatetime),
                'endDatetime' => new \DateTimeImmutable($message->endDatetime),
                'refunded' => $message->refunded,
            ]);

        $this->mailer->send($email);
    }
}
