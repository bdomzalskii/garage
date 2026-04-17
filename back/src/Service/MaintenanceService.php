<?php

namespace App\Service;

use App\Entity\Bridge;
use App\Entity\Reservation;
use App\Enum\BridgeType;
use App\Enum\ReservationStatus;
use App\Message\ReservationCancelledMaintenanceMessage;
use App\Message\ReservationReassignedMessage;
use App\Repository\BridgeRepository;
use App\Repository\ReservationRepository;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\MessageBusInterface;

class MaintenanceService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly ReservationRepository $reservationRepository,
        private readonly BridgeRepository $bridgeRepository,
        private readonly StripeService $stripeService,
        private readonly MessageBusInterface $bus,
        private readonly LoggerInterface $logger,
    ) {
    }

    /**
     * Returns upcoming confirmed reservations for a bridge.
     *
     * @return Reservation[]
     */
    public function getUpcomingReservations(Bridge $bridge): array
    {
        return $this->entityManager->createQuery(
            'SELECT r FROM App\Entity\Reservation r
             WHERE r.bridge = :bridge
             AND r.status = :status
             AND r.startDatetime > :now
             ORDER BY r.startDatetime ASC'
        )
            ->setParameter('bridge', $bridge)
            ->setParameter('status', ReservationStatus::CONFIRMED)
            ->setParameter('now', new \DateTimeImmutable())
            ->getResult();
    }

    /**
     * Returns all confirmed upcoming reservations on bridges currently in maintenance.
     *
     * @return Reservation[]
     */
    public function getReservationsOnMaintenanceBridges(): array
    {
        return $this->entityManager->createQuery(
            'SELECT r FROM App\Entity\Reservation r
             JOIN r.bridge b
             WHERE b.isMaintenance = true
             AND r.status = :status
             AND r.startDatetime > :now
             ORDER BY r.startDatetime ASC'
        )
            ->setParameter('status', ReservationStatus::CONFIRMED)
            ->setParameter('now', new \DateTimeImmutable())
            ->getResult();
    }

    /**
     * Dispatches the reassignment email for a reservation.
     */
    public function dispatchReassigned(Reservation $reservation, string $oldBridgeName): void
    {
        $this->bus->dispatch(new ReservationReassignedMessage(
            $reservation->getId(),
            $oldBridgeName,
        ));
    }

    /**
     * Returns a preview of upcoming reservations and their suggested alternative bridge.
     * Does not modify anything.
     *
     * @return array<int, array{reservation: Reservation, suggestedBridge: ?Bridge}>
     */
    public function previewReassignments(Bridge $bridge): array
    {
        $reservations = $this->getUpcomingReservations($bridge);
        $preview = [];

        foreach ($reservations as $reservation) {
            $preview[] = [
                'reservation' => $reservation,
                'suggestedBridge' => $this->findAlternativeBridge($reservation, $bridge),
            ];
        }

        return $preview;
    }

    /**
     * Tries to reassign a reservation to another available bridge.
     * Returns true if reassigned, false if cancelled.
     */
    public function reassignOrCancel(Reservation $reservation): bool
    {
        $oldBridge = $reservation->getBridge();
        $newBridge = $this->findAlternativeBridge($reservation, $oldBridge);

        if (null !== $newBridge) {
            $reservation->setBridge($newBridge);
            $this->entityManager->flush();

            $this->bus->dispatch(new ReservationReassignedMessage(
                $reservation->getId(),
                $oldBridge->getName(),
            ));

            return true;
        }

        // No bridge available — cancel and refund
        $reservation->setStatus(ReservationStatus::CANCELLED);
        $this->entityManager->flush();

        if (null !== $reservation->getStripePaymentIntentId()) {
            try {
                $this->stripeService->refund($reservation->getStripePaymentIntentId());
            } catch (\Exception $e) {
                $this->logger->error('Stripe refund failed during maintenance cancellation', [
                    'reservationId' => $reservation->getId(),
                    'paymentIntentId' => $reservation->getStripePaymentIntentId(),
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $this->bus->dispatch(new ReservationCancelledMaintenanceMessage(
            $reservation->getUser()->getId(),
            $reservation->getUser()->getEmail(),
            $reservation->getUser()->getFirstName(),
            $oldBridge->getName(),
            $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
            $reservation->getEndDatetime()->format(\DateTimeInterface::ATOM),
        ));

        return false;
    }

    public function findAlternativeBridge(Reservation $reservation, Bridge $excludedBridge): ?Bridge
    {
        $bridges = $this->bridgeRepository->findBy(['isMaintenance' => false]);

        // Prioritize 2-column bridges, randomize within each group
        $twoCols = [];
        $fourCols = [];

        foreach ($bridges as $bridge) {
            if ($bridge->getId() === $excludedBridge->getId()) {
                continue;
            }

            if ($this->reservationRepository->hasBridgeOverlappingReservation(
                $bridge->getId(),
                $reservation->getStartDatetime(),
                $reservation->getEndDatetime(),
                $reservation->getId(),
            )) {
                continue;
            }

            if (BridgeType::TWO_COLUMNS === $bridge->getType()) {
                $twoCols[] = $bridge;
            } else {
                $fourCols[] = $bridge;
            }
        }

        if (!empty($twoCols)) {
            return $twoCols[array_rand($twoCols)];
        }

        if (!empty($fourCols)) {
            return $fourCols[array_rand($fourCols)];
        }

        return null;
    }
}
