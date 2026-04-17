<?php

namespace App\MessageHandler;

use App\Message\ReservationReassignedMessage;
use App\Repository\ReservationRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ReservationReassignedHandler
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(ReservationReassignedMessage $message): void
    {
        $reservation = $this->reservationRepository->find($message->reservationId);
        if (null === $reservation) {
            return;
        }

        $email = (new TemplatedEmail())
            ->to($reservation->getUser()->getEmail())
            ->subject('Modification de votre réservation au garage')
            ->htmlTemplate('email/reservation_reassigned.html.twig')
            ->context([
                'reservation' => $reservation,
                'oldBridgeName' => $message->oldBridgeName,
            ]);

        $this->mailer->send($email);
    }
}
