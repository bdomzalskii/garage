<?php

namespace App\Scheduler\Handler;

use App\Enum\ReservationStatus;
use App\Scheduler\Message\CompleteReservationsMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class CompleteReservationsHandler
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public function __invoke(CompleteReservationsMessage $message): void
    {
        $now = new \DateTimeImmutable();

        $this->entityManager->createQuery(
            'UPDATE App\Entity\Reservation r
             SET r.status = :completed
             WHERE r.status = :confirmed
             AND r.endDatetime < :now'
        )
            ->setParameter('completed', ReservationStatus::COMPLETED)
            ->setParameter('confirmed', ReservationStatus::CONFIRMED)
            ->setParameter('now', $now)
            ->execute();
    }
}
