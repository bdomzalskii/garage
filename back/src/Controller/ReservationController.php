<?php

namespace App\Controller;

use App\Entity\Reservation;
use App\Entity\User;
use App\Enum\ReservationStatus;
use App\Message\ReservationConfirmedMessage;
use App\Repository\BridgeRepository;
use App\Repository\InterventionRepository;
use App\Repository\ReservationRepository;
use App\Repository\VehicleRepository;
use App\Service\GarageScheduleService;
use App\Service\GiftCardService;
use App\Service\PricingService;
use App\Service\StripeService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;

class ReservationController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly BridgeRepository $bridgeRepository,
        private readonly ReservationRepository $reservationRepository,
        private readonly InterventionRepository $interventionRepository,
        private readonly VehicleRepository $vehicleRepository,
        private readonly GarageScheduleService $scheduleService,
        private readonly PricingService $pricingService,
        private readonly StripeService $stripeService,
        private readonly GiftCardService $giftCardService,
        private readonly MessageBusInterface $bus,
    ) {
    }

    #[Route('/api/reservations', name: 'api_reservation_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        if (!$user->isActive()) {
            return $this->json(['message' => 'Votre compte est désactivé.'], Response::HTTP_FORBIDDEN);
        }

        $data = json_decode($request->getContent(), true);

        if (!isset($data['bridgeId'], $data['startDatetime'], $data['endDatetime'])) {
            return $this->json(['message' => 'Les champs bridgeId, startDatetime et endDatetime sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $bridge = $this->bridgeRepository->find($data['bridgeId']);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if ($bridge->isMaintenance()) {
            return $this->json(['message' => 'Ce pont est en maintenance.'], Response::HTTP_CONFLICT);
        }

        try {
            $start = new \DateTimeImmutable($data['startDatetime']);
            $end = new \DateTimeImmutable($data['endDatetime']);
        } catch (\Exception) {
            return $this->json(['message' => 'Format de date invalide.'], Response::HTTP_BAD_REQUEST);
        }

        if ($start >= $end) {
            return $this->json(['message' => 'La date de fin doit être après la date de début.'], Response::HTTP_BAD_REQUEST);
        }

        $durationMinutes = (int) (($end->getTimestamp() - $start->getTimestamp()) / 60);

        if (!$this->pricingService->isValidDuration($durationMinutes)) {
            return $this->json(['message' => 'La durée doit être un multiple de 15 minutes et d\'au moins 30 minutes.'], Response::HTTP_BAD_REQUEST);
        }

        $date = $start->setTime(0, 0, 0);
        $opening = $this->scheduleService->getOpeningForDate($date);

        if (!$opening['isOpen']) {
            return $this->json(['message' => 'Le garage est fermé à cette date.'], Response::HTTP_CONFLICT);
        }

        if (!$this->scheduleService->isSlotWithinWindows($start, $end, $opening['windows'])) {
            return $this->json(['message' => 'Le créneau dépasse les horaires d\'ouverture ou tombe pendant une pause.'], Response::HTTP_CONFLICT);
        }

        if ($this->reservationRepository->hasUserOverlappingReservation($user->getId(), $start, $end)) {
            return $this->json(['message' => 'Vous avez déjà une réservation sur ce créneau.'], Response::HTTP_CONFLICT);
        }

        $hourlyRate = $this->pricingService->getHourlyRate($user);
        $totalPrice = $this->pricingService->calculateTotalPrice($durationMinutes, $hourlyRate);

        $vehicle = null;
        if (!empty($data['vehicleId'])) {
            $vehicle = $this->vehicleRepository->find($data['vehicleId']);
            if (null === $vehicle || $vehicle->getUser()->getId() !== $user->getId()) {
                return $this->json(['message' => 'Véhicule introuvable.'], Response::HTTP_NOT_FOUND);
            }
        }

        // Gift card validation (before transaction)
        $giftCardCodes = $data['giftCardCodes'] ?? [];
        $giftCardResult = null;
        if (!empty($giftCardCodes) && is_array($giftCardCodes)) {
            $giftCardResult = $this->giftCardService->applyGiftCards($giftCardCodes, $totalPrice);
            if (!empty($giftCardResult['errors'])) {
                return $this->json(['message' => implode(' ', $giftCardResult['errors'])], Response::HTTP_BAD_REQUEST);
            }
        }

        $giftCardTotal = $giftCardResult ? $giftCardResult['totalDeductedCents'] : 0;
        $stripeAmount = $totalPrice - $giftCardTotal;

        $customerId = $this->stripeService->getOrCreateCustomer($user);
        if (null === $user->getStripeCustomerId()) {
            $user->setStripeCustomerId($customerId);
            $this->entityManager->flush();
        }

        $conflictDetected = false;
        $reservation = null;
        $paymentIntent = null;

        $this->entityManager->wrapInTransaction(function () use (
            $bridge, $start, $end, $user, $hourlyRate, $totalPrice, $data, $vehicle,
            $giftCardResult, $giftCardTotal, $stripeAmount, $customerId,
            &$conflictDetected, &$reservation, &$paymentIntent,
        ): void {
            $this->entityManager->getConnection()->executeQuery(
                'SELECT id FROM bridge WHERE id = ? FOR UPDATE',
                [$bridge->getId()]
            );

            if ($this->reservationRepository->hasBridgeOverlappingReservation($bridge->getId(), $start, $end)) {
                $conflictDetected = true;

                return;
            }

            $reservation = new Reservation();
            $reservation->setUser($user);
            $reservation->setBridge($bridge);
            $reservation->setStartDatetime($start);
            $reservation->setEndDatetime($end);
            $reservation->setHourlyRate($hourlyRate);
            $reservation->setTotalPrice($totalPrice);
            $reservation->setGiftCardAmountCents($giftCardTotal);
            $reservation->setStripeAmountCents($stripeAmount);
            $reservation->setVehicle($vehicle);

            if (!empty($data['interventionIds']) && is_array($data['interventionIds'])) {
                foreach ($data['interventionIds'] as $interventionId) {
                    $intervention = $this->interventionRepository->find($interventionId);
                    if (null !== $intervention) {
                        $reservation->addIntervention($intervention);
                    }
                }
            }

            if ($stripeAmount > 0) {
                $reservation->setStatus(ReservationStatus::PENDING_PAYMENT);
            } else {
                $reservation->setStatus(ReservationStatus::CONFIRMED);
            }

            $this->entityManager->persist($reservation);
            $this->entityManager->flush();

            // Deduct gift card balances inside the transaction
            if (null !== $giftCardResult && !empty($giftCardResult['deductions'])) {
                $this->giftCardService->deductBalances($giftCardResult['deductions'], $reservation);
                $this->entityManager->flush();
            }

            if ($stripeAmount > 0) {
                $metadata = [
                    'reservation_id' => (string) $reservation->getId(),
                    'user_id' => (string) $user->getId(),
                ];

                $paymentIntent = $this->stripeService->createPaymentIntent($stripeAmount, 'eur', $metadata, $customerId);
                $reservation->setStripePaymentIntentId($paymentIntent['id']);
                $this->entityManager->flush();
            }
        });

        if ($conflictDetected) {
            return $this->json(['message' => 'Ce pont n\'est plus disponible sur ce créneau.'], Response::HTTP_CONFLICT);
        }

        // If fully covered by gift cards, dispatch confirmation
        if (0 === $stripeAmount) {
            $this->bus->dispatch(new ReservationConfirmedMessage($reservation->getId()));
        }

        $customerSessionSecret = $stripeAmount > 0
            ? $this->stripeService->createCustomerSession($customerId)
            : null;

        return $this->json([
            'id' => $reservation->getId(),
            'status' => $reservation->getStatus()->value,
            'bridge' => [
                'id' => $bridge->getId(),
                'name' => $bridge->getName(),
            ],
            'startDatetime' => $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $reservation->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'durationMinutes' => $durationMinutes,
            'hourlyRate' => $hourlyRate,
            'totalPrice' => round($totalPrice / 100, 2),
            'giftCardAmount' => round($giftCardTotal / 100, 2),
            'stripeAmount' => round($stripeAmount / 100, 2),
            'stripeClientSecret' => $paymentIntent ? $paymentIntent['clientSecret'] : null,
            'customerSessionClientSecret' => $customerSessionSecret,
        ], Response::HTTP_CREATED);
    }

    #[Route('/api/reservations/{id}', name: 'api_reservation_modify', methods: ['PUT'])]
    public function modify(int $id, Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation || $reservation->getUser()->getId() !== $user->getId()) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if (ReservationStatus::CONFIRMED !== $reservation->getStatus()) {
            return $this->json(['message' => 'Seules les réservations confirmées peuvent être modifiées.'], Response::HTTP_CONFLICT);
        }

        $hoursUntilStart = ($reservation->getStartDatetime()->getTimestamp() - time()) / 3600;
        if ($hoursUntilStart < 24) {
            return $this->json(['message' => 'La modification n\'est possible que jusqu\'à 24h avant le début.'], Response::HTTP_CONFLICT);
        }

        $data = json_decode($request->getContent(), true);

        if (!isset($data['startDatetime'], $data['endDatetime'])) {
            return $this->json(['message' => 'Les champs startDatetime et endDatetime sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $newBridgeId = isset($data['bridgeId']) ? (int) $data['bridgeId'] : $reservation->getBridge()->getId();
        $newBridge = $this->bridgeRepository->find($newBridgeId);
        if (null === $newBridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        if ($newBridge->isMaintenance()) {
            return $this->json(['message' => 'Ce pont est en maintenance.'], Response::HTTP_CONFLICT);
        }

        try {
            $newStart = new \DateTimeImmutable($data['startDatetime']);
            $newEnd = new \DateTimeImmutable($data['endDatetime']);
        } catch (\Exception) {
            return $this->json(['message' => 'Format de date invalide.'], Response::HTTP_BAD_REQUEST);
        }

        if ($newStart >= $newEnd) {
            return $this->json(['message' => 'La date de fin doit être après la date de début.'], Response::HTTP_BAD_REQUEST);
        }

        $newDuration = (int) (($newEnd->getTimestamp() - $newStart->getTimestamp()) / 60);
        if (!$this->pricingService->isValidDuration($newDuration)) {
            return $this->json(['message' => 'La durée doit être un multiple de 15 minutes et d\'au moins 30 minutes.'], Response::HTTP_BAD_REQUEST);
        }

        if ($newDuration < $reservation->getDurationInMinutes()) {
            return $this->json(['message' => 'La durée ne peut pas être réduite. Vous pouvez uniquement conserver ou augmenter la durée.'], Response::HTTP_BAD_REQUEST);
        }

        $date = $newStart->setTime(0, 0, 0);
        $opening = $this->scheduleService->getOpeningForDate($date);
        if (!$opening['isOpen']) {
            return $this->json(['message' => 'Le garage est fermé à cette date.'], Response::HTTP_CONFLICT);
        }
        if (!$this->scheduleService->isSlotWithinWindows($newStart, $newEnd, $opening['windows'])) {
            return $this->json(['message' => 'Le créneau dépasse les horaires d\'ouverture ou tombe pendant une pause.'], Response::HTTP_CONFLICT);
        }

        if ($this->reservationRepository->hasUserOverlappingReservation($user->getId(), $newStart, $newEnd, $reservation->getId())) {
            return $this->json(['message' => 'Vous avez déjà une réservation sur ce créneau.'], Response::HTTP_CONFLICT);
        }

        $hourlyRate = $reservation->getHourlyRate();
        $newTotalPrice = $this->pricingService->calculateTotalPrice($newDuration, $hourlyRate);
        $oldTotalPrice = $reservation->getTotalPrice();
        $priceDifference = $newTotalPrice - $oldTotalPrice;

        if ($priceDifference > 0) {
            return $this->handleModificationWithPayment(
                $reservation, $newBridge, $newStart, $newEnd, $newTotalPrice, $newDuration, $priceDifference, $hourlyRate, $user,
            );
        }

        return $this->handleModificationImmediate(
            $reservation, $newBridge, $newStart, $newEnd, $newTotalPrice, $newDuration, $hourlyRate,
        );
    }

    private function handleModificationWithPayment(
        Reservation $reservation,
        \App\Entity\Bridge $newBridge,
        \DateTimeImmutable $newStart,
        \DateTimeImmutable $newEnd,
        int $newTotalPrice,
        int $newDuration,
        int $priceDifference,
        int $hourlyRate,
        User $user,
    ): JsonResponse {
        $customerId = $this->stripeService->getOrCreateCustomer($user);
        if (null === $user->getStripeCustomerId()) {
            $user->setStripeCustomerId($customerId);
            $this->entityManager->flush();
        }

        $conflictDetected = false;
        $paymentIntent = null;

        $this->entityManager->wrapInTransaction(function () use (
            $reservation, $newBridge, $newStart, $newEnd, $newTotalPrice, $priceDifference, $user, $customerId,
            &$conflictDetected, &$paymentIntent,
        ): void {
            $this->entityManager->getConnection()->executeQuery(
                'SELECT id FROM bridge WHERE id = ? FOR UPDATE',
                [$newBridge->getId()]
            );

            if ($this->reservationRepository->hasBridgeOverlappingReservation($newBridge->getId(), $newStart, $newEnd, $reservation->getId())) {
                $conflictDetected = true;

                return;
            }

            $paymentIntent = $this->stripeService->createPaymentIntent($priceDifference, 'eur', [
                'type' => 'reservation_modification',
                'reservation_id' => (string) $reservation->getId(),
                'user_id' => (string) $user->getId(),
                'new_start_datetime' => $newStart->format(\DateTimeInterface::ATOM),
                'new_end_datetime' => $newEnd->format(\DateTimeInterface::ATOM),
                'new_bridge_id' => (string) $newBridge->getId(),
                'new_total_price' => (string) $newTotalPrice,
            ], $customerId);
        });

        if ($conflictDetected) {
            return $this->json(['message' => 'Ce créneau n\'est plus disponible sur ce pont.'], Response::HTTP_CONFLICT);
        }

        return $this->json([
            'id' => $reservation->getId(),
            'status' => $reservation->getStatus()->value,
            'bridge' => [
                'id' => $newBridge->getId(),
                'name' => $newBridge->getName(),
                'type' => $newBridge->getType()->value,
            ],
            'startDatetime' => $newStart->format(\DateTimeInterface::ATOM),
            'endDatetime' => $newEnd->format(\DateTimeInterface::ATOM),
            'durationMinutes' => $newDuration,
            'hourlyRate' => $hourlyRate,
            'totalPrice' => round($newTotalPrice / 100, 2),
            'oldTotalPrice' => round($reservation->getTotalPrice() / 100, 2),
            'priceDifference' => round($priceDifference / 100, 2),
            'stripeClientSecret' => $paymentIntent['clientSecret'],
        ]);
    }

    private function handleModificationImmediate(
        Reservation $reservation,
        \App\Entity\Bridge $newBridge,
        \DateTimeImmutable $newStart,
        \DateTimeImmutable $newEnd,
        int $newTotalPrice,
        int $newDuration,
        int $hourlyRate,
    ): JsonResponse {
        $conflictDetected = false;

        $this->entityManager->wrapInTransaction(function () use (
            $reservation, $newBridge, $newStart, $newEnd, $newTotalPrice,
            &$conflictDetected,
        ): void {
            $this->entityManager->getConnection()->executeQuery(
                'SELECT id FROM bridge WHERE id = ? FOR UPDATE',
                [$newBridge->getId()]
            );

            if ($this->reservationRepository->hasBridgeOverlappingReservation($newBridge->getId(), $newStart, $newEnd, $reservation->getId())) {
                $conflictDetected = true;

                return;
            }

            $reservation->setStartDatetime($newStart);
            $reservation->setEndDatetime($newEnd);
            $reservation->setBridge($newBridge);
            $reservation->setTotalPrice($newTotalPrice);
            $reservation->setReminderSentAt(null);

            $this->entityManager->flush();
        });

        if ($conflictDetected) {
            return $this->json(['message' => 'Ce créneau n\'est plus disponible sur ce pont.'], Response::HTTP_CONFLICT);
        }

        $this->bus->dispatch(new \App\Message\ReservationModifiedMessage($reservation->getId()));

        return $this->json([
            'id' => $reservation->getId(),
            'status' => $reservation->getStatus()->value,
            'bridge' => [
                'id' => $newBridge->getId(),
                'name' => $newBridge->getName(),
                'type' => $newBridge->getType()->value,
            ],
            'startDatetime' => $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $reservation->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'durationMinutes' => $newDuration,
            'hourlyRate' => $hourlyRate,
            'totalPrice' => round($newTotalPrice / 100, 2),
            'priceDifference' => 0,
            'stripeClientSecret' => null,
        ]);
    }

    #[Route('/api/reservations/{id}', name: 'api_reservation_get', methods: ['GET'])]
    public function get(int $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $reservation = $this->reservationRepository->find($id);
        if (null === $reservation || $reservation->getUser()->getId() !== $user->getId()) {
            return $this->json(['message' => 'Réservation introuvable.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($this->serialize($reservation));
    }

    /** @return array<string, mixed> */
    private function serialize(Reservation $reservation): array
    {
        return [
            'id' => $reservation->getId(),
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
            'createdAt' => $reservation->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ];
    }
}
