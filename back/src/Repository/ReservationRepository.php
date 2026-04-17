<?php

namespace App\Repository;

use App\Entity\Reservation;
use App\Enum\ReservationStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Reservation>
 */
class ReservationRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Reservation::class);
    }

    /**
     * Returns confirmed/pending reservations for a bridge on a given date.
     *
     * @return Reservation[]
     */
    public function findActiveForBridgeOnDate(int $bridgeId, \DateTimeImmutable $date): array
    {
        $start = $date->setTime(0, 0, 0);
        $end = $date->setTime(23, 59, 59);

        return $this->createQueryBuilder('r')
            ->where('r.bridge = :bridgeId')
            ->andWhere('r.status IN (:statuses)')
            ->andWhere('r.startDatetime < :end')
            ->andWhere('r.endDatetime > :start')
            ->setParameter('bridgeId', $bridgeId)
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::PENDING_PAYMENT])
            ->setParameter('start', $start)
            ->setParameter('end', $end)
            ->getQuery()
            ->getResult();
    }

    /**
     * Returns all reservations overlapping a given date (any status), with user and bridge eager-loaded.
     *
     * @return Reservation[]
     */
    public function findForDate(\DateTimeImmutable $date): array
    {
        $start = $date->setTime(0, 0, 0);
        $end = $date->setTime(23, 59, 59);

        return $this->createQueryBuilder('r')
            ->addSelect('u', 'b')
            ->join('r.user', 'u')
            ->join('r.bridge', 'b')
            ->where('r.startDatetime <= :end')
            ->andWhere('r.endDatetime >= :start')
            ->setParameter('start', $start)
            ->setParameter('end', $end)
            ->orderBy('r.startDatetime', 'ASC')
            ->getQuery()
            ->getResult();
    }

    /**
     * @return Reservation[]
     */
    public function findForDateRange(\DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        $start = $from->setTime(0, 0, 0);
        $end = $to->setTime(23, 59, 59);

        return $this->createQueryBuilder('r')
            ->addSelect('u', 'b')
            ->join('r.user', 'u')
            ->join('r.bridge', 'b')
            ->where('r.startDatetime <= :end')
            ->andWhere('r.endDatetime >= :start')
            ->setParameter('start', $start)
            ->setParameter('end', $end)
            ->orderBy('r.startDatetime', 'ASC')
            ->getQuery()
            ->getResult();
    }

    /**
     * @return array{items: Reservation[], total: int}
     */
    public function findPaginated(int $page, int $limit, ?string $status = null, ?int $bridgeId = null, ?string $search = null): array
    {
        $qb = $this->createQueryBuilder('r')
            ->addSelect('u', 'b')
            ->join('r.user', 'u')
            ->join('r.bridge', 'b');

        if (null !== $status) {
            $statusEnum = ReservationStatus::tryFrom($status);
            if (null !== $statusEnum) {
                $qb->andWhere('r.status = :status')->setParameter('status', $statusEnum);
            }
        }

        if (null !== $bridgeId) {
            $qb->andWhere('r.bridge = :bridgeId')->setParameter('bridgeId', $bridgeId);
        }

        if (null !== $search && '' !== trim($search)) {
            $qb->andWhere('u.firstName LIKE :search OR u.lastName LIKE :search OR u.email LIKE :search')
               ->setParameter('search', '%'.trim($search).'%');
        }

        $total = (int) (clone $qb)->select('COUNT(r.id)')->getQuery()->getSingleScalarResult();

        $items = $qb
            ->orderBy('r.startDatetime', 'DESC')
            ->setFirstResult(($page - 1) * $limit)
            ->setMaxResults($limit)
            ->getQuery()
            ->getResult();

        return ['items' => $items, 'total' => $total];
    }

    /**
     * @return Reservation[]
     */
    public function findActiveForMonth(\DateTimeImmutable $month): array
    {
        $start = $month->modify('first day of this month')->setTime(0, 0, 0);
        $end = $month->modify('last day of this month')->setTime(23, 59, 59);

        return $this->createQueryBuilder('r')
            ->addSelect('b')
            ->join('r.bridge', 'b')
            ->where('r.status IN (:statuses)')
            ->andWhere('r.startDatetime <= :end')
            ->andWhere('r.endDatetime >= :start')
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::PENDING_PAYMENT])
            ->setParameter('start', $start)
            ->setParameter('end', $end)
            ->getQuery()
            ->getResult();
    }

    /**
     * Checks if a user has any active reservation overlapping the given slot.
     */
    public function hasUserOverlappingReservation(int $userId, \DateTimeImmutable $start, \DateTimeImmutable $end, ?int $excludeId = null): bool
    {
        $qb = $this->createQueryBuilder('r')
            ->select('COUNT(r.id)')
            ->where('r.user = :userId')
            ->andWhere('r.status IN (:statuses)')
            ->andWhere('r.startDatetime < :end')
            ->andWhere('r.endDatetime > :start')
            ->setParameter('userId', $userId)
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::PENDING_PAYMENT])
            ->setParameter('start', $start)
            ->setParameter('end', $end);

        if (null !== $excludeId) {
            $qb->andWhere('r.id != :excludeId')->setParameter('excludeId', $excludeId);
        }

        return (int) $qb->getQuery()->getSingleScalarResult() > 0;
    }

    /**
     * Checks if a bridge has any active reservation overlapping the given slot.
     */
    public function hasBridgeOverlappingReservation(int $bridgeId, \DateTimeImmutable $start, \DateTimeImmutable $end, ?int $excludeId = null): bool
    {
        $qb = $this->createQueryBuilder('r')
            ->select('COUNT(r.id)')
            ->where('r.bridge = :bridgeId')
            ->andWhere('r.status IN (:statuses)')
            ->andWhere('r.startDatetime < :end')
            ->andWhere('r.endDatetime > :start')
            ->setParameter('bridgeId', $bridgeId)
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::PENDING_PAYMENT])
            ->setParameter('start', $start)
            ->setParameter('end', $end);

        if (null !== $excludeId) {
            $qb->andWhere('r.id != :excludeId')->setParameter('excludeId', $excludeId);
        }

        return (int) $qb->getQuery()->getSingleScalarResult() > 0;
    }
}
