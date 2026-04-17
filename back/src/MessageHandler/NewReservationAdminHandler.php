<?php

namespace App\MessageHandler;

use App\Message\NewReservationAdminMessage;
use App\Repository\ReservationRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class NewReservationAdminHandler
{
    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly MailerInterface $mailer,
        #[Autowire(env: 'ADMIN_EMAIL')]
        private readonly string $adminEmail,
    ) {
    }

    public function __invoke(NewReservationAdminMessage $message): void
    {
        $reservation = $this->reservationRepository->find($message->reservationId);
        if (null === $reservation) {
            return;
        }

        $email = (new TemplatedEmail())
            ->to($this->adminEmail)
            ->subject('Nouvelle réservation — '.$reservation->getUser()->getFirstName().' '.$reservation->getUser()->getLastName())
            ->htmlTemplate('email/new_reservation_admin.html.twig')
            ->context(['reservation' => $reservation]);

        $this->mailer->send($email);
    }
}
