<?php

namespace App\MessageHandler;

use App\Message\ReservationModifiedMessage;
use App\Repository\ReservationRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ReservationModifiedHandler
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly MailerInterface $mailer,
        #[Autowire(env: 'ADMIN_EMAIL')]
        private readonly string $senderEmail,
    ) {
    }

    public function __invoke(ReservationModifiedMessage $message): void
    {
        $reservation = $this->reservationRepository->find($message->reservationId);
        if (null === $reservation) {
            return;
        }

        $email = (new TemplatedEmail())
            ->from($this->senderEmail)
            ->to($reservation->getUser()->getEmail())
            ->subject('Votre réservation a été modifiée')
            ->htmlTemplate('email/reservation_modified.html.twig')
            ->context([
                'reservation' => $reservation,
            ]);

        $this->mailer->send($email);
    }
}
