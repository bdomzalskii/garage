<?php

namespace App\MessageHandler;

use App\Message\ReservationRescheduledMessage;
use App\Repository\ReservationRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ReservationRescheduledHandler
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly MailerInterface $mailer,
        #[Autowire(env: 'ADMIN_EMAIL')]
        private readonly string $senderEmail,
    ) {
    }

    public function __invoke(ReservationRescheduledMessage $message): void
    {
        $reservation = $this->reservationRepository->find($message->reservationId);
        if (null === $reservation) {
            return;
        }

        $email = (new TemplatedEmail())
            ->from($this->senderEmail)
            ->to($reservation->getUser()->getEmail())
            ->subject('Votre réservation a été déplacée')
            ->htmlTemplate('email/reservation_rescheduled.html.twig')
            ->context([
                'reservation' => $reservation,
                'oldStartDatetime' => $message->oldStartDatetime,
                'oldBridgeName' => $message->oldBridgeName,
            ]);

        $this->mailer->send($email);
    }
}
