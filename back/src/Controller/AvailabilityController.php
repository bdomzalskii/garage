<?php

namespace App\Controller;

use App\Repository\BridgeRepository;
use App\Service\AvailabilityService;
use App\Service\GarageScheduleService;
use App\Service\PricingService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

class AvailabilityController extends AbstractController
{
    public function __construct(
        private readonly AvailabilityService $availabilityService,
        private readonly GarageScheduleService $scheduleService,
        private readonly BridgeRepository $bridgeRepository,
        private readonly PricingService $pricingService,
    ) {
    }

    #[Route('/api/availability', name: 'api_availability', methods: ['GET'])]
    public function allBridges(Request $request): JsonResponse
    {
        $dateStr = $request->query->get('date');
        if (!$dateStr || !\DateTimeImmutable::createFromFormat('Y-m-d', $dateStr)) {
            return $this->json(['message' => 'Le paramètre date (YYYY-MM-DD) est requis.'], Response::HTTP_BAD_REQUEST);
        }

        $date = \DateTimeImmutable::createFromFormat('Y-m-d', $dateStr)->setTime(0, 0, 0);

        return $this->json($this->availabilityService->getAvailabilityForDate($date));
    }

    #[Route('/api/availability/suggest', name: 'api_availability_suggest', methods: ['GET'])]
    public function suggest(Request $request): JsonResponse
    {
        $dateStr = $request->query->get('date');
        $duration = (int) $request->query->get('duration', 0);

        if (!$dateStr || !\DateTimeImmutable::createFromFormat('Y-m-d', $dateStr)) {
            return $this->json(['message' => 'Le paramètre date (YYYY-MM-DD) est requis.'], Response::HTTP_BAD_REQUEST);
        }

        if (!$this->pricingService->isValidDuration($duration)) {
            return $this->json(['message' => 'La durée doit être un multiple de 15 minutes et d\'au moins 30 minutes.'], Response::HTTP_BAD_REQUEST);
        }

        $date = \DateTimeImmutable::createFromFormat('Y-m-d', $dateStr)->setTime(0, 0, 0);
        $result = $this->availabilityService->suggest($date, $duration);

        if (null === $result) {
            return $this->json(['message' => 'Aucun pont disponible pour ce créneau.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($result);
    }

    #[Route('/api/availability/calendar', name: 'api_availability_calendar', methods: ['GET'])]
    public function calendar(Request $request): JsonResponse
    {
        $monthStr = $request->query->get('month');
        if (!$monthStr || !\DateTimeImmutable::createFromFormat('Y-m', $monthStr)) {
            return $this->json(['message' => 'Le paramètre month (YYYY-MM) est requis.'], Response::HTTP_BAD_REQUEST);
        }

        $month = \DateTimeImmutable::createFromFormat('Y-m-d', $monthStr.'-01');

        return $this->json($this->availabilityService->getMonthCalendarWithLevels($month));
    }

    #[Route('/api/bridges/{id}/availability', name: 'api_bridge_availability', methods: ['GET'])]
    public function singleBridge(int $id, Request $request): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $dateStr = $request->query->get('date');
        if (!$dateStr || !\DateTimeImmutable::createFromFormat('Y-m-d', $dateStr)) {
            return $this->json(['message' => 'Le paramètre date (YYYY-MM-DD) est requis.'], Response::HTTP_BAD_REQUEST);
        }

        $date = \DateTimeImmutable::createFromFormat('Y-m-d', $dateStr)->setTime(0, 0, 0);

        return $this->json($this->availabilityService->getBridgeAvailabilityForDate($bridge, $date));
    }
}
