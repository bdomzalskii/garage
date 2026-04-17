<?php

namespace App\Repository;

use App\Entity\GiftCard;
use App\Entity\User;
use App\Enum\GiftCardStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<GiftCard> */
class GiftCardRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, GiftCard::class);
    }

    public function findActiveByCode(string $code): ?GiftCard
    {
        $card = $this->findOneBy(['code' => $code, 'status' => GiftCardStatus::ACTIVE]);
        if (null === $card || $card->isExpired() || $card->getRemainingAmountCents() <= 0) {
            return null;
        }

        return $card;
    }

    /** @return GiftCard[] */
    public function findPendingGiftEmails(): array
    {
        return $this->createQueryBuilder('g')
            ->where('g.status = :status')
            ->andWhere('g.isGift = true')
            ->andWhere('g.giftEmailSentAt IS NULL')
            ->andWhere('g.scheduledSendAt <= :now')
            ->setParameter('status', GiftCardStatus::ACTIVE)
            ->setParameter('now', new \DateTimeImmutable())
            ->getQuery()
            ->getResult();
    }

    /** @return GiftCard[] */
    public function findByBuyerUser(User $user): array
    {
        return $this->createQueryBuilder('g')
            ->where('g.buyerUser = :user')
            ->andWhere('g.status != :pending')
            ->setParameter('user', $user)
            ->setParameter('pending', GiftCardStatus::PENDING_PAYMENT)
            ->orderBy('g.createdAt', 'DESC')
            ->getQuery()
            ->getResult();
    }

    /** @return GiftCard[] */
    public function findExpiredActive(): array
    {
        return $this->createQueryBuilder('g')
            ->where('g.status = :status')
            ->andWhere('g.expiresAt < :now')
            ->setParameter('status', GiftCardStatus::ACTIVE)
            ->setParameter('now', new \DateTimeImmutable())
            ->getQuery()
            ->getResult();
    }

    /** @return array{items: GiftCard[], total: int} */
    public function findPaginated(int $page, int $limit, ?string $status = null, ?string $search = null): array
    {
        $qb = $this->createQueryBuilder('g')
            ->orderBy('g.createdAt', 'DESC');

        if (null !== $status) {
            $qb->andWhere('g.status = :status')
                ->setParameter('status', GiftCardStatus::from($status));
        }

        if (null !== $search) {
            $qb->andWhere('g.code LIKE :search OR g.buyerEmail LIKE :search OR g.recipientEmail LIKE :search')
                ->setParameter('search', '%'.$search.'%');
        }

        $total = (clone $qb)->select('COUNT(g.id)')->getQuery()->getSingleScalarResult();

        $items = $qb->setFirstResult(($page - 1) * $limit)
            ->setMaxResults($limit)
            ->getQuery()
            ->getResult();

        return ['items' => $items, 'total' => (int) $total];
    }

    public function isCodeUnique(string $code): bool
    {
        return null === $this->findOneBy(['code' => $code]);
    }
}
