<?php

namespace App\Controller\Admin;

use App\Entity\ExceptionalClosure;
use App\Entity\ExceptionalOpening;
use App\Repository\ExceptionalClosureRepository;
use App\Repository\ExceptionalOpeningRepository;
use App\Repository\GarageScheduleRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin')]
class ScheduleController extends AbstractController
{
    private const int MAX_DAY_OF_WEEK = 6;

    public function __construct(
        private readonly GarageScheduleRepository $scheduleRepository,
        private readonly ExceptionalClosureRepository $closureRepository,
        private readonly ExceptionalOpeningRepository $openingRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('/schedule', name: 'api_admin_schedule_list', methods: ['GET'])]
    public function listSchedule(): JsonResponse
    {
        $schedules = $this->scheduleRepository->findBy([], ['dayOfWeek' => 'ASC']);

        return $this->json(array_map(fn ($s) => [
            'id' => $s->getId(),
            'dayOfWeek' => $s->getDayOfWeek(),
            'isOpen' => $s->isOpen(),
            'openTime' => $s->getOpenTime()?->format('H:i'),
            'closeTime' => $s->getCloseTime()?->format('H:i'),
            'breakStartTime' => $s->getBreakStartTime()?->format('H:i'),
            'breakEndTime' => $s->getBreakEndTime()?->format('H:i'),
        ], $schedules));
    }

    #[Route('/schedule/{dayOfWeek}', name: 'api_admin_schedule_update', methods: ['PUT'])]
    public function updateSchedule(int $dayOfWeek, Request $request): JsonResponse
    {
        if ($dayOfWeek < 0 || $dayOfWeek > self::MAX_DAY_OF_WEEK) {
            return $this->json(['message' => 'dayOfWeek doit être entre 0 (lundi) et 6 (dimanche).'], Response::HTTP_BAD_REQUEST);
        }

        $schedule = $this->scheduleRepository->findOneBy(['dayOfWeek' => $dayOfWeek]);
        if (null === $schedule) {
            return $this->json(['message' => 'Horaire introuvable pour ce jour.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['isOpen'])) {
            $schedule->setIsOpen((bool) $data['isOpen']);
        }
        if (array_key_exists('openTime', $data)) {
            $schedule->setOpenTime(null !== $data['openTime'] ? new \DateTime($data['openTime']) : null);
        }
        if (array_key_exists('closeTime', $data)) {
            $schedule->setCloseTime(null !== $data['closeTime'] ? new \DateTime($data['closeTime']) : null);
        }
        if (array_key_exists('breakStartTime', $data)) {
            $schedule->setBreakStartTime(null !== $data['breakStartTime'] ? new \DateTime($data['breakStartTime']) : null);
        }
        if (array_key_exists('breakEndTime', $data)) {
            $schedule->setBreakEndTime(null !== $data['breakEndTime'] ? new \DateTime($data['breakEndTime']) : null);
        }

        $this->entityManager->flush();

        return $this->json([
            'id' => $schedule->getId(),
            'dayOfWeek' => $schedule->getDayOfWeek(),
            'isOpen' => $schedule->isOpen(),
            'openTime' => $schedule->getOpenTime()?->format('H:i'),
            'closeTime' => $schedule->getCloseTime()?->format('H:i'),
            'breakStartTime' => $schedule->getBreakStartTime()?->format('H:i'),
            'breakEndTime' => $schedule->getBreakEndTime()?->format('H:i'),
        ]);
    }

    #[Route('/closures', name: 'api_admin_closures_list', methods: ['GET'])]
    public function listClosures(): JsonResponse
    {
        $closures = $this->closureRepository->findBy([], ['startDatetime' => 'ASC']);

        return $this->json(array_map(fn ($c) => $this->serializeClosure($c), $closures));
    }

    #[Route('/closures', name: 'api_admin_closures_create', methods: ['POST'])]
    public function createClosure(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        $isFullDay = (bool) ($data['isFullDay'] ?? true);

        if ($isFullDay) {
            if (!isset($data['startDate'], $data['endDate'])) {
                return $this->json(['message' => 'Les champs startDate et endDate sont obligatoires pour une fermeture journée complète.'], Response::HTTP_BAD_REQUEST);
            }
            $start = new \DateTimeImmutable($data['startDate'].'T00:00:00');
            $end = new \DateTimeImmutable($data['endDate'].'T23:59:59');
        } else {
            if (!isset($data['date'], $data['startTime'], $data['endTime'])) {
                return $this->json(['message' => 'Les champs date, startTime et endTime sont obligatoires pour une fermeture partielle.'], Response::HTTP_BAD_REQUEST);
            }
            $start = new \DateTimeImmutable($data['date'].'T'.$data['startTime'].':00');
            $end = new \DateTimeImmutable($data['date'].'T'.$data['endTime'].':00');
        }

        $closure = new ExceptionalClosure();
        $closure->setIsFullDay($isFullDay);
        $closure->setStartDatetime($start);
        $closure->setEndDatetime($end);
        $closure->setReason($data['reason'] ?? null);

        $this->entityManager->persist($closure);
        $this->entityManager->flush();

        return $this->json($this->serializeClosure($closure), Response::HTTP_CREATED);
    }

    #[Route('/closures/{id}', name: 'api_admin_closures_delete', methods: ['DELETE'])]
    public function deleteClosure(int $id): JsonResponse
    {
        $closure = $this->closureRepository->find($id);
        if (null === $closure) {
            return $this->json(['message' => 'Fermeture introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($closure);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/openings', name: 'api_admin_openings_list', methods: ['GET'])]
    public function listOpenings(): JsonResponse
    {
        $openings = $this->openingRepository->findBy([], ['startDatetime' => 'ASC']);

        return $this->json(array_map(fn ($o) => $this->serializeOpening($o), $openings));
    }

    #[Route('/openings', name: 'api_admin_openings_create', methods: ['POST'])]
    public function createOpening(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        if (!isset($data['date'], $data['openTime'], $data['closeTime'])) {
            return $this->json(['message' => 'Les champs date, openTime et closeTime sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $opening = new ExceptionalOpening();
        $opening->setStartDatetime(new \DateTimeImmutable($data['date'].'T'.$data['openTime'].':00'));
        $opening->setEndDatetime(new \DateTimeImmutable($data['date'].'T'.$data['closeTime'].':00'));
        $opening->setReason($data['reason'] ?? null);

        $breakStart = $data['breakStartTime'] ?? null;
        $breakEnd = $data['breakEndTime'] ?? null;
        $opening->setBreakStartTime(null !== $breakStart ? new \DateTime($breakStart) : null);
        $opening->setBreakEndTime(null !== $breakEnd ? new \DateTime($breakEnd) : null);

        $this->entityManager->persist($opening);
        $this->entityManager->flush();

        return $this->json($this->serializeOpening($opening), Response::HTTP_CREATED);
    }

    #[Route('/openings/{id}', name: 'api_admin_openings_delete', methods: ['DELETE'])]
    public function deleteOpening(int $id): JsonResponse
    {
        $opening = $this->openingRepository->find($id);
        if (null === $opening) {
            return $this->json(['message' => 'Ouverture introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($opening);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    /** @return array<string, mixed> */
    private function serializeClosure(ExceptionalClosure $c): array
    {
        return [
            'id' => $c->getId(),
            'isFullDay' => $c->isFullDay(),
            'startDatetime' => $c->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $c->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'reason' => $c->getReason(),
        ];
    }

    /** @return array<string, mixed> */
    private function serializeOpening(ExceptionalOpening $o): array
    {
        return [
            'id' => $o->getId(),
            'startDatetime' => $o->getStartDatetime()->format(\DateTimeInterface::ATOM),
            'endDatetime' => $o->getEndDatetime()->format(\DateTimeInterface::ATOM),
            'breakStartTime' => $o->getBreakStartTime()?->format('H:i'),
            'breakEndTime' => $o->getBreakEndTime()?->format('H:i'),
            'reason' => $o->getReason(),
        ];
    }
}
