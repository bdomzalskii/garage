<?php

namespace App\Repository;

use App\Entity\GiftCardUsage;
use App\Entity\Reservation;
use App\Entity\Subscription;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<GiftCardUsage> */
class GiftCardUsageRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, GiftCardUsage::class);
    }

    /** @return GiftCardUsage[] */
    public function findByReservation(Reservation $reservation): array
    {
        return $this->findBy(['reservation' => $reservation]);
    }

    /** @return GiftCardUsage[] */
    public function findBySubscription(Subscription $subscription): array
    {
        return $this->findBy(['subscription' => $subscription]);
    }
}
