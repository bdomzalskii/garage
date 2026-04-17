<?php

namespace App\MessageHandler;

use App\Message\ReservationCancelledMaintenanceMessage;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ReservationCancelledMaintenanceHandler
{
    public function __construct(
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(ReservationCancelledMaintenanceMessage $message): void
    {
        $email = (new TemplatedEmail())
            ->to($message->userEmail)
            ->subject('Annulation de votre réservation au garage')
            ->htmlTemplate('email/reservation_cancelled_maintenance.html.twig')
            ->context([
                'userFirstName' => $message->userFirstName,
                'bridgeName' => $message->bridgeName,
                'startDatetime' => new \DateTimeImmutable($message->startDatetime),
                'endDatetime' => new \DateTimeImmutable($message->endDatetime),
            ]);

        $this->mailer->send($email);
    }
}
