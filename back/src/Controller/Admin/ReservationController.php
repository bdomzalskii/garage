<?php

namespace App\Controller\Admin;

use App\Enum\ReservationStatus;
use App\Message\ReservationCancelledAdminMessage;
use App\Message\ReservationRescheduledMessage;
use App\Repository\BridgeRepository;
use App\Repository\ReservationRepository;
use App\Service\GiftCardService;
use App\Service\StripeService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/reservations')]
class ReservationController extends AbstractController
{
    private const int REFUND_THRESHOLD_HOURS = 24;

    public function __construct(
        private readonly ReservationRepository $reservationRepository,
        private readonly BridgeRepository $bridgeRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly StripeService $stripeService,
        private readonly GiftCardService $giftCardService,
        private readonly MessageBusInterface $bus,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('', name: 'api_admin_reservations_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $fromParam = $request->query->get('from');
        $toParam = $request->query->get('to');
        if (null !== $fromParam && null !== $toParam) {
            try {
                $from = new \DateTimeImmutable($fromParam);
                $to = new \DateTimeImmutable($toParam);
            } catch (\Exception) {
                return $this->json(['message' => 'Date invalide.'], Response::HTTP_BAD_REQUEST);
            }

            $reservations = $this->reservationRepository->findForDateRange($from, $to);

            return $this->json(array_map(fn ($r) => $this->serialize($r), $reservations));
        }

        $dateParam = $request->query->get('date');
        if (null !== $dateParam) {
            try {
                $date = new \DateTimeImmutable($dateParam);
            } catch (\Exception) {
                return $this->json(['message' => 'Date invalide.'], Response::HTTP_BAD_REQUEST);
            }

            $reservations = $this->reservationRepository->findForDate($date);

            return $this->json(array_map(fn ($r) => $this->serialize($r), $reservations));
        }

        $page = max(1, (int) $request->query->get('page', 1));
        $limit = min(100, max(1, (int) $request->query->get('limit', 20)));

        $result = $this->reservationRepository->findPaginated(
            page: $page,
            limit: $limit,
            status: $request->query->get('status'),
            bridgeId: $request->query->get('bridgeId') ? (int) $request->query->get('bridgeId') : null,
            search: $request->query->get('search'),
        );

        return $this->json([
            'items' => array_map(fn ($r) => $this->serialize($r), $result['items']),
            'total' => $result['total'],
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    #[Route('/{id}', name: 'api_admin_reservations_get', methods: ['GET'])]
    public function get(int $id): JsonResponse
    {
        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($this->serialize($reservation));
    }

    #[Route('/{id}/cancel', name: 'api_admin_reservations_cancel', methods: ['PATCH'])]
    public function cancel(int $id): JsonResponse
    {
        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if (!in_array($reservation->getStatus(), [ReservationStatus::CONFIRMED, ReservationStatus::PENDING_PAYMENT])) {
            return $this->json(['message' => 'Cette réservation ne peut pas être annulée.'], Response::HTTP_CONFLICT);
        }

        $refunded = false;
        $giftCardRefundedCents = 0;
        $stripeRefundedCents = 0;

        $hoursUntilStart = ($reservation->getStartDatetime()->getTimestamp() - time()) / 3600;
        $canRefund = ReservationStatus::CONFIRMED === $reservation->getStatus()
            && $hoursUntilStart > self::REFUND_THRESHOLD_HOURS;

        if ($canRefund) {
            // Re-credit gift cards
            $giftCardRefundedCents = $this->giftCardService->refundForReservation($reservation);

            // Refund Stripe portion
            if ($reservation->getStripeAmountCents() > 0 && null !== $reservation->getStripePaymentIntentId()) {
                try {
                    $this->stripeService->refund(
                        $reservation->getStripePaymentIntentId(),
                        $reservation->getStripeAmountCents(),
                    );
                    $stripeRefundedCents = $reservation->getStripeAmountCents();
                    $refunded = true;
                } catch (\Exception $e) {
                    $this->logger->error('Stripe refund failed on admin cancel', [
                        'reservationId' => $reservation->getId(),
                        'paymentIntentId' => $reservation->getStripePaymentIntentId(),
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            if ($giftCardRefundedCents > 0) {
                $refunded = true;
            }
        }

        $reservation->setStatus(ReservationStatus::CANCELLED);
        $this->entityManager->flush();

        $this->bus->dispatch(new ReservationCancelledAdminMessage(
            $reservation->getUser()->getId(),
            $reservation->getUser()->getEmail(),
            $reservation->getUser()->getFirstName(),
            $reservation->getBridge()->getName(),
            $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
            $reservation->getEndDatetime()->format(\DateTimeInterface::ATOM),
            $refunded,
        ));

        return $this->json([
            ...$this->serialize($reservation),
            'refunded' => $refunded,
            'giftCardRefunded' => round($giftCardRefundedCents / 100, 2),
            'stripeRefunded' => round($stripeRefundedCents / 100, 2),
        ]);
    }

    #[Route('/{id}/complete', name: 'api_admin_reservations_complete', methods: ['PATCH'])]
    public function complete(int $id): JsonResponse
    {
        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if (ReservationStatus::CONFIRMED !== $reservation->getStatus()) {
            return $this->json(['message' => 'Seules les réservations confirmées peuvent être marquées comme terminées.'], Response::HTTP_CONFLICT);
        }

        $reservation->setStatus(ReservationStatus::COMPLETED);
        $this->entityManager->flush();

        return $this->json($this->serialize($reservation));
    }

    #[Route('/{id}/reschedule', name: 'api_admin_reservations_reschedule', methods: ['PATCH'])]
    public function reschedule(int $id, Request $request): JsonResponse
    {
        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if (ReservationStatus::CONFIRMED !== $reservation->getStatus()) {
            return $this->json(['message' => 'Seules les réservations confirmées peuvent être déplacées.'], Response::HTTP_CONFLICT);
        }

        $data = json_decode($request->getContent(), true);

        if (!isset($data['startDatetime'], $data['bridgeId'])) {
            return $this->json(['message' => 'Les champs startDatetime et bridgeId sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        try {
            $newStart = new \DateTimeImmutable($data['startDatetime']);
        } catch (\Exception) {
            return $this->json(['message' => 'Date invalide.'], Response::HTTP_BAD_REQUEST);
        }

        $newBridge = $this->bridgeRepository->find((int) $data['bridgeId']);
        if (null === $newBridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $newEnd = $newStart->modify(sprintf('+%d minutes', $reservation->getDurationInMinutes()));

        $hasOverlap = $this->reservationRepository->hasBridgeOverlappingReservation(
            $newBridge->getId(),
            $newStart,
            $newEnd,
            $reservation->getId(),
        );

        if ($hasOverlap) {
            return $this->json(['message' => 'Ce créneau est déjà occupé sur ce pont.'], Response::HTTP_CONFLICT);
        }

        $oldStartDatetime = $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM);
        $oldBridgeName = $reservation->getBridge()->getName();

        $reservation->setStartDatetime($newStart);
        $reservation->setEndDatetime($newEnd);
        $reservation->setBridge($newBridge);
        $this->entityManager->flush();

        $this->bus->dispatch(new ReservationRescheduledMessage(
            $reservation->getId(),
            $oldStartDatetime,
            $oldBridgeName,
        ));

        return $this->json($this->serialize($reservation));
    }

    #[Route('/{id}/notes', name: 'api_admin_reservations_notes', methods: ['PUT'])]
    public function notes(int $id, Request $request): JsonResponse
    {
        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);
        $reservation->setAdminNotes($data['notes'] ?? null);
        $this->entityManager->flush();

        return $this->json($this->serialize($reservation));
    }

    #[Route('/export', name: 'api_admin_reservations_export', methods: ['GET'])]
    public function export(Request $request): StreamedResponse
    {
        $result = $this->reservationRepository->findPaginated(
            page: 1,
            limit: 10000,
            status: $request->query->get('status'),
            bridgeId: $request->query->get('bridgeId') ? (int) $request->query->get('bridgeId') : null,
            search: $request->query->get('search'),
        );

        $response = new StreamedResponse(function () use ($result) {
            $handle = fopen('php://output', 'w');
            // BOM for Excel UTF-8
            fwrite($handle, "\xEF\xBB\xBF");
            fputcsv($handle, ['ID', 'Client', 'Email', 'Pont', 'Date', 'Début', 'Fin', 'Durée (min)', 'Statut', 'Tarif (€/h)', 'Total (€)'], ';');

            foreach ($result['items'] as $r) {
                fputcsv($handle, [
                    $r->getId(),
                    $r->getUser()->getFirstName().' '.$r->getUser()->getLastName(),
                    $r->getUser()->getEmail(),
                    $r->getBridge()->getName(),
                    $r->getStartDatetime()->format('d/m/Y'),
                    $r->getStartDatetime()->format('H:i'),
                    $r->getEndDatetime()->format('H:i'),
                    $r->getDurationInMinutes(),
                    $r->getStatus()->value,
                    $r->getHourlyRate(),
                    number_format($r->getTotalPrice() / 100, 2, ',', ''),
                ], ';');
            }

            fclose($handle);
        });

        $response->headers->set('Content-Type', 'text/csv; charset=UTF-8');
        $response->headers->set('Content-Disposition', 'attachment; filename="reservations.csv"');

        return $response;
    }

    /** @return array<string, mixed> */
    private function serialize(\App\Entity\Reservation $reservation): array
    {
        return [
            'id' => $reservation->getId(),
            'user' => [
                'id' => $reservation->getUser()->getId(),
                'email' => $reservation->getUser()->getEmail(),
                'firstName' => $reservation->getUser()->getFirstName(),
                'lastName' => $reservation->getUser()->getLastName(),
            ],
            'bridge' => [
                'id' => $reservation->getBridge()->getId(),
                'name' => $reservation->getBridge()->getName(),
                'type' => $reservation->getBridge()->getType()->value,
            ],
            'startDatetime' => $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $reservation->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'durationMinutes' => $reservation->getDurationInMinutes(),
            'status' => $reservation->getStatus()->value,
            'hourlyRate' => $reservation->getHourlyRate(),
            'totalPrice' => round($reservation->getTotalPrice() / 100, 2),
            'interventions' => array_map(fn ($i) => [
                'id' => $i->getId(),
                'name' => $i->getName(),
            ], $reservation->getInterventions()->toArray()),
            'vehicle' => null !== $reservation->getVehicle() ? [
                'id' => $reservation->getVehicle()->getId(),
                'brand' => $reservation->getVehicle()->getBrand(),
                'model' => $reservation->getVehicle()->getModel(),
                'licensePlate' => $reservation->getVehicle()->getLicensePlate(),
            ] : null,
            'adminNotes' => $reservation->getAdminNotes(),
            'createdAt' => $reservation->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ];
    }
}
