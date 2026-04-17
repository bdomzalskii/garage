<?php

namespace App\Scheduler\Handler;

use App\Enum\ReservationStatus;
use App\Message\ReservationReminderMessage;
use App\Scheduler\Message\SendRemindersMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Messenger\MessageBusInterface;

#[AsMessageHandler]
final class SendRemindersHandler
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function __invoke(SendRemindersMessage $message): void
    {
        $now = new \DateTimeImmutable();
        $windowStart = $now->modify('+23 hours +55 minutes');
        $windowEnd = $now->modify('+24 hours +5 minutes');

        $reservations = $this->entityManager->createQuery(
            'SELECT r FROM App\Entity\Reservation r
             WHERE r.status = :status
             AND r.startDatetime BETWEEN :windowStart AND :windowEnd
             AND r.reminderSentAt IS NULL'
        )
            ->setParameter('status', ReservationStatus::CONFIRMED)
            ->setParameter('windowStart', $windowStart)
            ->setParameter('windowEnd', $windowEnd)
            ->getResult();

        foreach ($reservations as $reservation) {
            $reservation->setReminderSentAt(new \DateTimeImmutable());
            $this->bus->dispatch(new ReservationReminderMessage($reservation->getId()));
        }

        $this->entityManager->flush();
    }
}
