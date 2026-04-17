<?php

namespace App\Controller;

use App\Repository\ExceptionalClosureRepository;
use App\Repository\ExceptionalOpeningRepository;
use App\Repository\GarageScheduleRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

class ScheduleController extends AbstractController
{
    public function __construct(
        private readonly GarageScheduleRepository $scheduleRepository,
        private readonly ExceptionalClosureRepository $closureRepository,
        private readonly ExceptionalOpeningRepository $openingRepository,
    ) {
    }

    #[Route('/api/schedule', name: 'api_schedule', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        $schedules = $this->scheduleRepository->findBy([], ['dayOfWeek' => 'ASC']);
        $closures = $this->closureRepository->findBy([], ['startDatetime' => 'ASC']);
        $openings = $this->openingRepository->findBy([], ['startDatetime' => 'ASC']);

        return $this->json([
            'schedule' => array_map(fn ($s) => [
                'dayOfWeek' => $s->getDayOfWeek(),
                'isOpen' => $s->isOpen(),
                'openTime' => $s->getOpenTime()?->format('H:i'),
                'closeTime' => $s->getCloseTime()?->format('H:i'),
                'breakStartTime' => $s->getBreakStartTime()?->format('H:i'),
                'breakEndTime' => $s->getBreakEndTime()?->format('H:i'),
            ], $schedules),
            'exceptionalClosures' => array_map(fn ($c) => [
                'id' => $c->getId(),
                'isFullDay' => $c->isFullDay(),
                'startDatetime' => $c->getStartDatetime()->format(\DateTimeInterface::ATOM),
                'endDatetime' => $c->getEndDatetime()->format(\DateTimeInterface::ATOM),
                'reason' => $c->getReason(),
            ], $closures),
            'exceptionalOpenings' => array_map(fn ($o) => [
                'id' => $o->getId(),
                'startDatetime' => $o->getStartDatetime()->format(\DateTimeInterface::ATOM),
                'endDatetime' => $o->getEndDatetime()->format(\DateTimeInterface::ATOM),
                'breakStartTime' => $o->getBreakStartTime()?->format('H:i'),
                'breakEndTime' => $o->getBreakEndTime()?->format('H:i'),
                'reason' => $o->getReason(),
            ], $openings),
        ]);
    }
}
