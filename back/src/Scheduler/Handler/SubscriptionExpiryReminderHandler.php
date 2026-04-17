<?php

namespace App\Scheduler\Handler;

use App\Message\SubscriptionExpiryNotification;
use App\Scheduler\Message\SubscriptionExpiryReminderMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Messenger\MessageBusInterface;

#[AsMessageHandler]
final class SubscriptionExpiryReminderHandler
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function __invoke(SubscriptionExpiryReminderMessage $message): void
    {
        $now = new \DateTimeImmutable();
        $windowStart = $now->modify('+6 days +23 hours');
        $windowEnd = $now->modify('+7 days +1 hour');

        $subscriptions = $this->entityManager->createQuery(
            'SELECT s FROM App\Entity\Subscription s
             WHERE s.expiresAt BETWEEN :start AND :end'
        )
            ->setParameter('start', $windowStart)
            ->setParameter('end', $windowEnd)
            ->getResult();

        foreach ($subscriptions as $subscription) {
            $this->bus->dispatch(new SubscriptionExpiryNotification($subscription->getId()));
        }
    }
}
