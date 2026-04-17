<?php

namespace App\Scheduler\Handler;

use App\Enum\ReservationStatus;
use App\Repository\ReservationRepository;
use App\Scheduler\Message\ExpirePendingReservationsMessage;
use App\Service\StripeService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class ExpirePendingReservationsHandler
{
    private const EXPIRATION_MINUTES = 5;

    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly StripeService $stripeService,
        private readonly LoggerInterface $logger,
    ) {
    }

    public function __invoke(ExpirePendingReservationsMessage $message): void
    {
        $threshold = new \DateTimeImmutable(sprintf('-%d minutes', self::EXPIRATION_MINUTES));

        $expired = $this->reservationRepository->createQueryBuilder('r')
            ->where('r.status = :status')
            ->andWhere('r.createdAt < :threshold')
            ->setParameter('status', ReservationStatus::PENDING_PAYMENT)
            ->setParameter('threshold', $threshold)
            ->getQuery()
            ->getResult();

        foreach ($expired as $reservation) {
            $reservation->setStatus(ReservationStatus::CANCELLED);

            if (null !== $reservation->getStripePaymentIntentId()) {
                try {
                    $this->stripeService->cancelPaymentIntent($reservation->getStripePaymentIntentId());
                } catch (\Exception $e) {
                    $this->logger->warning('Failed to cancel Stripe PaymentIntent', [
                        'reservationId' => $reservation->getId(),
                        'paymentIntentId' => $reservation->getStripePaymentIntentId(),
                        'error' => $e->getMessage(),
                    ]);
                }
            }
        }

        $this->entityManager->flush();
    }
}
