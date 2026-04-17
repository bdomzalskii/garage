<?php

namespace App\MessageHandler;

use App\Message\NewReservationAdminMessage;
use App\Message\ReservationConfirmedMessage;
use App\Repository\ReservationRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Messenger\MessageBusInterface;

#[AsMessageHandler]
final class ReservationConfirmedHandler
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly MailerInterface $mailer,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function __invoke(ReservationConfirmedMessage $message): void
    {
        $reservation = $this->reservationRepository->find($message->reservationId);
        if (null === $reservation) {
            return;
        }

        $email = (new TemplatedEmail())
            ->to($reservation->getUser()->getEmail())
            ->subject('Votre réservation est confirmée')
            ->htmlTemplate('email/reservation_confirmed.html.twig')
            ->context(['reservation' => $reservation]);

        $this->mailer->send($email);

        $this->bus->dispatch(new NewReservationAdminMessage($reservation->getId()));
    }
}
