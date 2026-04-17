<?php

namespace App\Controller\Admin;

use App\Entity\Bridge;
use App\Enum\BridgeType;
use App\Repository\BridgeRepository;
use App\Service\MaintenanceService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/bridges')]
class BridgeController extends AbstractController
{
    public function __construct(
        private readonly BridgeRepository $bridgeRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly MaintenanceService $maintenanceService,
    ) {
    }

    #[Route('', name: 'api_admin_bridges_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json(array_map(
            fn ($b) => $this->serialize($b),
            $this->bridgeRepository->findBy([], ['name' => 'ASC'])
        ));
    }

    #[Route('', name: 'api_admin_bridges_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        if (!isset($data['name'], $data['type'])) {
            return $this->json(['message' => 'Les champs name et type sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $type = BridgeType::tryFrom($data['type']);
        if (null === $type) {
            return $this->json(['message' => 'Type invalide. Valeurs acceptées : 2_columns, 4_columns.'], Response::HTTP_BAD_REQUEST);
        }

        $bridge = new Bridge();
        $bridge->setName($data['name']);
        $bridge->setType($type);
        $bridge->setDescription($data['description'] ?? null);
        $bridge->setIsMaintenance($data['isMaintenance'] ?? false);

        $this->entityManager->persist($bridge);
        $this->entityManager->flush();

        return $this->json($this->serialize($bridge), Response::HTTP_CREATED);
    }

    #[Route('/maintenance/reservations', name: 'api_admin_bridges_maintenance_reservations', methods: ['GET'])]
    public function maintenanceReservations(): JsonResponse
    {
        $reservations = $this->maintenanceService->getReservationsOnMaintenanceBridges();

        return $this->json(array_map(fn ($r) => [
            'id' => $r->getId(),
            'bridge' => ['id' => $r->getBridge()->getId(), 'name' => $r->getBridge()->getName()],
            'user' => [
                'id' => $r->getUser()->getId(),
                'firstName' => $r->getUser()->getFirstName(),
                'lastName' => $r->getUser()->getLastName(),
                'email' => $r->getUser()->getEmail(),
            ],
            'startDatetime' => $r->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $r->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'totalPrice' => round($r->getTotalPrice() / 100, 2),
            'status' => $r->getStatus()->value,
        ], $reservations));
    }

    #[Route('/{id}', name: 'api_admin_bridges_update', methods: ['PUT'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['name'])) {
            $bridge->setName($data['name']);
        }
        if (isset($data['type'])) {
            $type = BridgeType::tryFrom($data['type']);
            if (null === $type) {
                return $this->json(['message' => 'Type invalide.'], Response::HTTP_BAD_REQUEST);
            }
            $bridge->setType($type);
        }
        if (array_key_exists('description', $data)) {
            $bridge->setDescription($data['description']);
        }
        if (isset($data['isMaintenance'])) {
            $bridge->setIsMaintenance((bool) $data['isMaintenance']);
        }

        $this->entityManager->flush();

        return $this->json($this->serialize($bridge));
    }

    #[Route('/{id}', name: 'api_admin_bridges_delete', methods: ['DELETE'])]
    public function delete(int $id): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($bridge);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/upcoming-reservations', name: 'api_admin_bridges_upcoming_reservations', methods: ['GET'])]
    public function upcomingReservations(int $id): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $reservations = $this->maintenanceService->getUpcomingReservations($bridge);

        return $this->json(array_map(fn ($r) => [
            'id' => $r->getId(),
            'user' => [
                'id' => $r->getUser()->getId(),
                'firstName' => $r->getUser()->getFirstName(),
                'lastName' => $r->getUser()->getLastName(),
                'email' => $r->getUser()->getEmail(),
            ],
            'startDatetime' => $r->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $r->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'durationMinutes' => $r->getDurationInMinutes(),
            'totalPrice' => round($r->getTotalPrice() / 100, 2),
            'interventions' => array_map(fn ($i) => ['id' => $i->getId(), 'name' => $i->getName()], $r->getInterventions()->toArray()),
        ], $reservations));
    }

    #[Route('/{id}/maintenance/preview', name: 'api_admin_bridges_maintenance_preview', methods: ['GET'])]
    public function maintenancePreview(int $id): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $preview = $this->maintenanceService->previewReassignments($bridge);

        return $this->json(array_map(fn ($item) => [
            'reservation' => [
                'id' => $item['reservation']->getId(),
                'user' => [
                    'id' => $item['reservation']->getUser()->getId(),
                    'firstName' => $item['reservation']->getUser()->getFirstName(),
                    'lastName' => $item['reservation']->getUser()->getLastName(),
                    'email' => $item['reservation']->getUser()->getEmail(),
                ],
                'startDatetime' => $item['reservation']->getStartDatetime()->format(\DateTimeInterface::ATOM),
                'endDatetime' => $item['reservation']->getEndDatetime()->format(\DateTimeInterface::ATOM),
                'durationMinutes' => $item['reservation']->getDurationInMinutes(),
            ],
            'suggestedBridge' => null !== $item['suggestedBridge'] ? [
                'id' => $item['suggestedBridge']->getId(),
                'name' => $item['suggestedBridge']->getName(),
            ] : null,
        ], $preview));
    }

    #[Route('/{id}/maintenance', name: 'api_admin_bridges_maintenance', methods: ['PATCH'])]
    public function toggleMaintenance(int $id, Request $request): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true) ?? [];
        $wasMaintenance = $bridge->isMaintenance();
        $bridge->setIsMaintenance(!$wasMaintenance);
        $this->entityManager->flush();

        $result = ['bridge' => $this->serialize($bridge), 'reassigned' => [], 'stuck' => []];

        // Process assignments only when putting INTO maintenance
        if (!$wasMaintenance) {
            $assignments = $data['assignments'] ?? [];
            $assignedIds = array_column($assignments, 'reservationId');
            $upcoming = $this->maintenanceService->getUpcomingReservations($bridge);

            foreach ($assignments as $assignment) {
                $reservationId = (int) $assignment['reservationId'];
                $newBridgeId = isset($assignment['bridgeId']) ? (int) $assignment['bridgeId'] : null;

                $reservation = array_values(array_filter($upcoming, fn ($r) => $r->getId() === $reservationId))[0] ?? null;
                $newBridge = null !== $newBridgeId ? $this->bridgeRepository->find($newBridgeId) : null;

                if (null === $reservation || null === $newBridge) {
                    continue;
                }

                $oldBridgeName = $reservation->getBridge()->getName();
                $reservation->setBridge($newBridge);
                $this->entityManager->flush();

                $this->maintenanceService->dispatchReassigned($reservation, $oldBridgeName);

                $result['reassigned'][] = [
                    'id' => $reservation->getId(),
                    'user' => $reservation->getUser()->getEmail(),
                    'newBridge' => $newBridge->getName(),
                    'startDatetime' => $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
                ];
            }

            // Reservations not in assignments remain confirmed on the maintenance bridge (stuck)
            foreach ($upcoming as $reservation) {
                if (!in_array($reservation->getId(), $assignedIds, true)) {
                    $result['stuck'][] = [
                        'id' => $reservation->getId(),
                        'user' => $reservation->getUser()->getEmail(),
                        'startDatetime' => $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
                    ];
                }
            }
        }

        return $this->json($result);
    }

    /** @return array<string, mixed> */
    private function serialize(Bridge $bridge): array
    {
        return [
            'id' => $bridge->getId(),
            'name' => $bridge->getName(),
            'type' => $bridge->getType()->value,
            'isMaintenance' => $bridge->isMaintenance(),
            'description' => $bridge->getDescription(),
            'photo' => $bridge->getPhoto(),
        ];
    }
}
