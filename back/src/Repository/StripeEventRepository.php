<?php

namespace App\Repository;

use App\Entity\StripeEvent;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<StripeEvent>
 */
class StripeEventRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, StripeEvent::class);
    }

    public function isProcessed(string $eventId): bool
    {
        return null !== $this->find($eventId);
    }

    public function markProcessed(string $eventId, string $type): void
    {
        $this->getEntityManager()->persist(new StripeEvent($eventId, $type));
        $this->getEntityManager()->flush();
    }
}
