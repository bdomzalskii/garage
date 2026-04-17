<?php

namespace App\MessageHandler;

use App\Message\ReservationReminderMessage;
use App\Repository\ReservationRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ReservationReminderHandler
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(ReservationReminderMessage $message): void
    {
        $reservation = $this->reservationRepository->find($message->reservationId);
        if (null === $reservation) {
            return;
        }

        $equipments = [];
        foreach ($reservation->getInterventions() as $intervention) {
            foreach ($intervention->getEquipments() as $equipment) {
                $equipments[$equipment->getId()] = $equipment;
            }
        }

        $email = (new TemplatedEmail())
            ->to($reservation->getUser()->getEmail())
            ->subject('Rappel : votre réservation demain au garage')
            ->htmlTemplate('email/reservation_reminder.html.twig')
            ->context([
                'reservation' => $reservation,
                'equipments' => array_values($equipments),
            ]);

        $this->mailer->send($email);
    }
}
