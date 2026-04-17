<?php

namespace App\Repository;

use App\Entity\Lift;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Lift>
 */
class LiftRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Lift::class);
    }

    /**
     * Trouve les ponts qui n'ont AUCUNE réservation chevauchant la période donnée.
     *
     * @return Lift[]
     */
    public function findAvailableLifts(\DateTimeImmutable $startAt, \DateTimeImmutable $endAt): array
    {
        $qb = $this->createQueryBuilder('l');

        // On cherche les ponts où il existe une réservation qui chevauche
        // Chevauchement : (ResaStart < DemandEnd) AND (ResaEnd > DemandStart)
        $subQuery = $this->getEntityManager()->createQueryBuilder()
            ->select('1')
            ->from('App\Entity\Reservation', 'r')
            ->where('r.lift = l')
            ->andWhere('r.startAt < :endAt')
            ->andWhere('r.endAt > :startAt');

        // On veut les ponts où cette sous-requête ne renvoie RIEN (NOT EXISTS)
        $qb->where($qb->expr()->not($qb->expr()->exists($subQuery->getDQL())))
           ->andWhere('l.isUnderMaintenance = false') // Et pas en maintenance
           ->setParameter('startAt', $startAt)
           ->setParameter('endAt', $endAt);

        return $qb->getQuery()->getResult();
    }
}
