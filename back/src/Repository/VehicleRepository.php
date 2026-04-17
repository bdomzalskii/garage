<?php

namespace App\Repository;

use App\Entity\Vehicle;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Vehicle> */
class VehicleRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Vehicle::class);
    }

    /** @return Vehicle[] */
    public function findByUser(int $userId): array
    {
        return $this->createQueryBuilder('v')
            ->where('v.user = :userId')
            ->setParameter('userId', $userId)
            ->orderBy('v.isDefault', 'DESC')
            ->addOrderBy('v.createdAt', 'ASC')
            ->getQuery()
            ->getResult();
    }

    public function isLicensePlateTaken(string $licensePlate, ?int $excludeVehicleId = null): bool
    {
        $qb = $this->createQueryBuilder('v')
            ->select('COUNT(v.id)')
            ->where('v.licensePlate = :plate')
            ->setParameter('plate', $licensePlate);

        if (null !== $excludeVehicleId) {
            $qb->andWhere('v.id != :excludeId')
                ->setParameter('excludeId', $excludeVehicleId);
        }

        return (int) $qb->getQuery()->getSingleScalarResult() > 0;
    }
}
