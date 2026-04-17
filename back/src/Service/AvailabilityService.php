<?php

namespace App\Service;

use App\Entity\Bridge;
use App\Enum\BridgeType;
use App\Repository\BridgeRepository;
use App\Repository\ReservationRepository;

class AvailabilityService
{
    private const SLOT_DURATION_MINUTES = 15;

    public function __construct(
        private readonly BridgeRepository $bridgeRepository,
        private readonly ReservationRepository $reservationRepository,
        private readonly GarageScheduleService $scheduleService,
    ) {
    }

    /**
     * Returns availability for all bridges on a given date.
     *
     * @return array<string, mixed>
     */
    public function getAvailabilityForDate(\DateTimeImmutable $date): array
    {
        $opening = $this->scheduleService->getOpeningForDate($date);

        if (!$opening['isOpen']) {
            return [
                'date' => $date->format('Y-m-d'),
                'isOpen' => false,
                'bridges' => [],
            ];
        }

        $bridges = $this->bridgeRepository->findAll();
        $bridgesData = [];

        foreach ($bridges as $bridge) {
            $bridgesData[] = $this->getBridgeAvailability($bridge, $date, $opening['windows']);
        }

        return [
            'date' => $date->format('Y-m-d'),
            'isOpen' => true,
            'openingHours' => [
                'open' => $opening['openTime']->format('H:i'),
                'close' => $opening['closeTime']->format('H:i'),
            ],
            'windows' => array_map(fn ($w) => [
                'open' => $w['openTime']->format('H:i'),
                'close' => $w['closeTime']->format('H:i'),
            ], $opening['windows']),
            'bridges' => $bridgesData,
        ];
    }

    /**
     * Returns availability for a single bridge on a given date.
     *
     * @return array<string, mixed>
     */
    public function getBridgeAvailabilityForDate(Bridge $bridge, \DateTimeImmutable $date): array
    {
        $opening = $this->scheduleService->getOpeningForDate($date);

        if (!$opening['isOpen']) {
            return [
                'date' => $date->format('Y-m-d'),
                'isOpen' => false,
                'bridge' => $this->serializeBridge($bridge),
            ];
        }

        return [
            'date' => $date->format('Y-m-d'),
            'isOpen' => true,
            'openingHours' => [
                'open' => $opening['openTime']->format('H:i'),
                'close' => $opening['closeTime']->format('H:i'),
            ],
            'windows' => array_map(fn ($w) => [
                'open' => $w['openTime']->format('H:i'),
                'close' => $w['closeTime']->format('H:i'),
            ], $opening['windows']),
            'bridge' => $this->getBridgeAvailability($bridge, $date, $opening['windows']),
        ];
    }

    /**
     * Suggests a bridge and slot for a given date and duration.
     * Prioritizes 2-column bridges, falls back to 4-column.
     *
     * @return array<string, mixed>|null
     */
    public function suggest(\DateTimeImmutable $date, int $durationMinutes): ?array
    {
        $opening = $this->scheduleService->getOpeningForDate($date);

        if (!$opening['isOpen']) {
            return null;
        }

        $bridges = $this->bridgeRepository->findAll();

        usort($bridges, static function (Bridge $a, Bridge $b): int {
            $priority = [BridgeType::TWO_COLUMNS->value => 0, BridgeType::FOUR_COLUMNS->value => 1];

            return $priority[$a->getType()->value] <=> $priority[$b->getType()->value]
                ?: random_int(0, 1) * 2 - 1;
        });

        $twoColumnsCandidates = [];
        $fourColumnsCandidates = [];

        foreach ($bridges as $bridge) {
            if ($bridge->isMaintenance()) {
                continue;
            }

            $slot = $this->findFirstAvailableSlot($bridge, $date, $opening['windows'], $durationMinutes);
            if (null === $slot) {
                continue;
            }

            if (BridgeType::TWO_COLUMNS === $bridge->getType()) {
                $twoColumnsCandidates[] = ['bridge' => $bridge, 'slot' => $slot];
            } else {
                $fourColumnsCandidates[] = ['bridge' => $bridge, 'slot' => $slot];
            }
        }

        $is4ColumnsFallback = false;
        $candidates = $twoColumnsCandidates;

        if (empty($candidates)) {
            $candidates = $fourColumnsCandidates;
            $is4ColumnsFallback = true;
        }

        if (empty($candidates)) {
            return null;
        }

        $chosen = $candidates[array_rand($candidates)];

        return [
            'bridge' => $this->serializeBridge($chosen['bridge']),
            'slot' => [
                'start' => $chosen['slot']['start']->format('H:i'),
                'end' => $chosen['slot']['end']->format('H:i'),
            ],
            'is4ColumnsFallback' => $is4ColumnsFallback,
        ];
    }

    /**
     * @param array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}> $windows
     *
     * @return array<string, mixed>
     */
    private function getBridgeAvailability(Bridge $bridge, \DateTimeImmutable $date, array $windows): array
    {
        $reservations = $this->reservationRepository->findActiveForBridgeOnDate($bridge->getId(), $date);

        $reservedSlots = [];
        foreach ($reservations as $reservation) {
            $reservedSlots[] = [
                'start' => $reservation->getStartDatetime()->format('H:i'),
                'end' => $reservation->getEndDatetime()->format('H:i'),
            ];
        }

        $freeSlots = $this->computeFreeSlots($windows, $reservations);
        $maxContiguous = empty($freeSlots) ? 0 : max(array_column($freeSlots, 'maxDurationMinutes'));

        return [
            ...$this->serializeBridge($bridge),
            'reservedSlots' => $reservedSlots,
            'freeSlots' => $freeSlots,
            'maxContiguousDurationMinutes' => $maxContiguous,
        ];
    }

    /**
     * Computes free slots across all open windows, excluding reservations.
     *
     * @param array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}> $windows
     * @param \App\Entity\Reservation[]                                                 $reservations
     *
     * @return list<array<string, mixed>>
     */
    private function computeFreeSlots(array $windows, array $reservations): array
    {
        if (empty($windows)) {
            return [];
        }

        $tz = $windows[0]['openTime']->getTimezone();

        // Build sorted busy intervals from reservations
        $busyIntervals = [];
        foreach ($reservations as $reservation) {
            $busyIntervals[] = [
                'start' => $reservation->getStartDatetime()->getTimestamp(),
                'end' => $reservation->getEndDatetime()->getTimestamp(),
            ];
        }
        usort($busyIntervals, static fn ($a, $b) => $a['start'] - $b['start']);

        $freeSlots = [];

        foreach ($windows as $window) {
            $cursor = $window['openTime']->getTimestamp();
            $closeTimestamp = $window['closeTime']->getTimestamp();

            foreach ($busyIntervals as $busy) {
                if ($busy['end'] <= $cursor) {
                    continue;
                }
                if ($busy['start'] >= $closeTimestamp) {
                    break;
                }

                if ($busy['start'] > $cursor) {
                    $duration = (int) (($busy['start'] - $cursor) / 60);
                    if ($duration >= self::SLOT_DURATION_MINUTES) {
                        $freeSlots[] = [
                            'start' => (new \DateTimeImmutable('@'.$cursor))->setTimezone($tz)->format('H:i'),
                            'end' => (new \DateTimeImmutable('@'.$busy['start']))->setTimezone($tz)->format('H:i'),
                            'maxDurationMinutes' => $duration,
                        ];
                    }
                }

                if ($busy['end'] > $cursor) {
                    $cursor = $busy['end'];
                }
            }

            if ($cursor < $closeTimestamp) {
                $duration = (int) (($closeTimestamp - $cursor) / 60);
                if ($duration >= self::SLOT_DURATION_MINUTES) {
                    $freeSlots[] = [
                        'start' => (new \DateTimeImmutable('@'.$cursor))->setTimezone($tz)->format('H:i'),
                        'end' => $window['closeTime']->format('H:i'),
                        'maxDurationMinutes' => $duration,
                    ];
                }
            }
        }

        return $freeSlots;
    }

    /**
     * @param array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}> $windows
     *
     * @return array<string, mixed>|null
     */
    private function findFirstAvailableSlot(Bridge $bridge, \DateTimeImmutable $date, array $windows, int $durationMinutes): ?array
    {
        $reservations = $this->reservationRepository->findActiveForBridgeOnDate($bridge->getId(), $date);
        $freeSlots = $this->computeFreeSlots($windows, $reservations);

        foreach ($freeSlots as $slot) {
            if ($slot['maxDurationMinutes'] >= $durationMinutes) {
                $start = \DateTimeImmutable::createFromFormat('Y-m-d H:i', $date->format('Y-m-d').' '.$slot['start']);
                $end = $start->modify("+{$durationMinutes} minutes");

                return ['start' => $start, 'end' => $end];
            }
        }

        return null;
    }

    /**
     * @return array<string, string> ['2026-04-07' => 'high'|'medium'|'low'|'full'|'closed', ...]
     */
    public function getMonthCalendarWithLevels(\DateTimeImmutable $month): array
    {
        $year = (int) $month->format('Y');
        $m = (int) $month->format('m');
        $daysInMonth = (int) $month->format('t');

        $bridges = $this->bridgeRepository->findAll();
        $activeBridges = array_filter($bridges, static fn (Bridge $b) => !$b->isMaintenance());
        $bridgeCount = count($activeBridges);

        $reservations = $this->reservationRepository->findActiveForMonth($month);

        $reservationsByDayBridge = [];
        foreach ($reservations as $reservation) {
            $dayKey = $reservation->getStartDatetime()->format('Y-m-d');
            $bridgeId = $reservation->getBridge()->getId();
            $reservationsByDayBridge[$dayKey][$bridgeId][] = $reservation;
        }

        $calendar = [];
        for ($day = 1; $day <= $daysInMonth; ++$day) {
            $date = \DateTimeImmutable::createFromFormat('Y-m-d', sprintf('%04d-%02d-%02d', $year, $m, $day));
            $opening = $this->scheduleService->getOpeningForDate($date);

            if (!$opening['isOpen'] || 0 === $bridgeCount) {
                $calendar[$date->format('Y-m-d')] = 'closed';
                continue;
            }

            $totalCapacityMinutes = 0;
            foreach ($opening['windows'] as $w) {
                $totalCapacityMinutes += (int) (($w['closeTime']->getTimestamp() - $w['openTime']->getTimestamp()) / 60);
            }
            $totalCapacityMinutes *= $bridgeCount;

            if (0 === $totalCapacityMinutes) {
                $calendar[$date->format('Y-m-d')] = 'closed';
                continue;
            }

            $dayStr = $date->format('Y-m-d');
            $totalFreeMinutes = 0;

            foreach ($activeBridges as $bridge) {
                $dayReservations = $reservationsByDayBridge[$dayStr][$bridge->getId()] ?? [];
                $freeSlots = $this->computeFreeSlots($opening['windows'], $dayReservations);
                foreach ($freeSlots as $slot) {
                    $totalFreeMinutes += $slot['maxDurationMinutes'];
                }
            }

            $ratio = $totalFreeMinutes / $totalCapacityMinutes;

            if ($totalFreeMinutes < self::SLOT_DURATION_MINUTES) {
                $calendar[$dayStr] = 'full';
            } elseif ($ratio < 0.2) {
                $calendar[$dayStr] = 'low';
            } elseif ($ratio < 0.5) {
                $calendar[$dayStr] = 'medium';
            } else {
                $calendar[$dayStr] = 'high';
            }
        }

        return $calendar;
    }

    /** @return array<string, mixed> */
    private function serializeBridge(Bridge $bridge): array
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
