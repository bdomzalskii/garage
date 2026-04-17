<?php

namespace App\Service;

use App\Entity\ExceptionalClosure;
use App\Entity\ExceptionalOpening;
use App\Entity\GarageSchedule;
use App\Repository\ExceptionalClosureRepository;
use App\Repository\ExceptionalOpeningRepository;
use App\Repository\GarageScheduleRepository;

class GarageScheduleService
{
    public function __construct(
        private readonly GarageScheduleRepository $scheduleRepository,
        private readonly ExceptionalClosureRepository $closureRepository,
        private readonly ExceptionalOpeningRepository $openingRepository,
    ) {
    }

    /**
     * Returns whether the garage is open on a given date and the list of open time windows.
     *
     * Priority: full-day ExceptionalClosure > ExceptionalOpening > GarageSchedule
     * Partial ExceptionalClosures are subtracted from the resulting windows.
     *
     * @return array{
     *   isOpen: bool,
     *   windows: array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}>,
     *   openTime: \DateTimeImmutable|null,
     *   closeTime: \DateTimeImmutable|null,
     * }
     */
    public function getOpeningForDate(\DateTimeImmutable $date): array
    {
        $dayStart = $date->setTime(0, 0, 0);
        $dayEnd = $date->setTime(23, 59, 59);

        $closed = ['isOpen' => false, 'windows' => [], 'openTime' => null, 'closeTime' => null];

        // 1. Full-day closure → closed all day
        if (null !== $this->getFullDayClosure($dayStart, $dayEnd)) {
            return $closed;
        }

        // 2. Base windows: exceptional opening > regular schedule
        $opening = $this->getActiveOpening($dayStart, $dayEnd);
        if (null !== $opening) {
            $windows = $this->buildOpeningWindows($opening, $date);
        } else {
            $dayOfWeek = (int) $date->format('N') - 1; // 0=Monday, 6=Sunday
            /** @var GarageSchedule|null $schedule */
            $schedule = $this->scheduleRepository->findOneBy(['dayOfWeek' => $dayOfWeek]);
            if (null === $schedule || !$schedule->isOpen()) {
                return $closed;
            }
            $windows = $this->buildScheduleWindows($schedule, $date);
        }

        // 3. Subtract partial closures
        foreach ($this->getPartialClosures($dayStart, $dayEnd) as $closure) {
            $windows = $this->subtractInterval($windows, $closure->getStartDatetime(), $closure->getEndDatetime());
        }

        if (empty($windows)) {
            return $closed;
        }

        return [
            'isOpen' => true,
            'windows' => $windows,
            'openTime' => $windows[0]['openTime'],
            'closeTime' => $windows[count($windows) - 1]['closeTime'],
        ];
    }

    /**
     * Checks whether a time slot [start, end] falls entirely within at least one open window.
     *
     * @param array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}> $windows
     */
    public function isSlotWithinWindows(\DateTimeImmutable $start, \DateTimeImmutable $end, array $windows): bool
    {
        foreach ($windows as $window) {
            if ($start >= $window['openTime'] && $end <= $window['closeTime']) {
                return true;
            }
        }

        return false;
    }

    /**
     * Returns an array of day statuses for a given month.
     *
     * @return array<string, string> ['2026-04-07' => 'open'|'closed', ...]
     */
    public function getMonthCalendar(\DateTimeImmutable $month): array
    {
        $year = (int) $month->format('Y');
        $m = (int) $month->format('m');
        $daysInMonth = (int) $month->format('t');

        $calendar = [];
        for ($day = 1; $day <= $daysInMonth; ++$day) {
            $date = \DateTimeImmutable::createFromFormat('Y-m-d', sprintf('%04d-%02d-%02d', $year, $m, $day));
            $opening = $this->getOpeningForDate($date);
            $calendar[$date->format('Y-m-d')] = $opening['isOpen'] ? 'open' : 'closed';
        }

        return $calendar;
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    /**
     * @return array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}>
     */
    private function buildScheduleWindows(GarageSchedule $schedule, \DateTimeImmutable $date): array
    {
        $tz = new \DateTimeZone(date_default_timezone_get());
        $dateStr = $date->format('Y-m-d');

        $open = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateStr.' '.($schedule->getOpenTime()?->format('H:i:s') ?? '00:00:00'), $tz);
        $close = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateStr.' '.($schedule->getCloseTime()?->format('H:i:s') ?? '23:59:59'), $tz);

        if ($schedule->hasBreak()) {
            $breakStart = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateStr.' '.$schedule->getBreakStartTime()->format('H:i:s'), $tz);
            $breakEnd = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateStr.' '.$schedule->getBreakEndTime()->format('H:i:s'), $tz);

            return [
                ['openTime' => $open,     'closeTime' => $breakStart],
                ['openTime' => $breakEnd, 'closeTime' => $close],
            ];
        }

        return [['openTime' => $open, 'closeTime' => $close]];
    }

    /**
     * @return array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}>
     */
    private function buildOpeningWindows(ExceptionalOpening $opening, \DateTimeImmutable $date): array
    {
        $tz = new \DateTimeZone(date_default_timezone_get());
        $dateStr = $date->format('Y-m-d');

        $open = \DateTimeImmutable::createFromInterface($opening->getStartDatetime());
        $close = \DateTimeImmutable::createFromInterface($opening->getEndDatetime());

        if ($opening->hasBreak()) {
            $breakStart = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateStr.' '.$opening->getBreakStartTime()->format('H:i:s'), $tz);
            $breakEnd = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateStr.' '.$opening->getBreakEndTime()->format('H:i:s'), $tz);

            return [
                ['openTime' => $open,     'closeTime' => $breakStart],
                ['openTime' => $breakEnd, 'closeTime' => $close],
            ];
        }

        return [['openTime' => $open, 'closeTime' => $close]];
    }

    /**
     * Subtracts a closed interval from a list of open windows.
     *
     * @param array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}> $windows
     *
     * @return array<array{openTime: \DateTimeImmutable, closeTime: \DateTimeImmutable}>
     */
    private function subtractInterval(array $windows, \DateTimeImmutable $closureStart, \DateTimeImmutable $closureEnd): array
    {
        $result = [];
        $cStart = $closureStart->getTimestamp();
        $cEnd = $closureEnd->getTimestamp();

        foreach ($windows as $window) {
            $wStart = $window['openTime']->getTimestamp();
            $wEnd = $window['closeTime']->getTimestamp();

            if ($cEnd <= $wStart || $cStart >= $wEnd) {
                // No overlap → keep as-is
                $result[] = $window;
            } elseif ($cStart <= $wStart && $cEnd >= $wEnd) {
                // Full overlap → drop window
            } else {
                // Partial overlap → split
                if ($cStart > $wStart) {
                    $result[] = ['openTime' => $window['openTime'], 'closeTime' => $closureStart];
                }
                if ($cEnd < $wEnd) {
                    $result[] = ['openTime' => $closureEnd, 'closeTime' => $window['closeTime']];
                }
            }
        }

        return $result;
    }

    private function getFullDayClosure(\DateTimeImmutable $dayStart, \DateTimeImmutable $dayEnd): ?ExceptionalClosure
    {
        $result = $this->closureRepository->createQueryBuilder('c')
            ->where('c.isFullDay = true')
            ->andWhere('c.startDatetime <= :dayEnd')
            ->andWhere('c.endDatetime >= :dayStart')
            ->setParameter('dayStart', $dayStart)
            ->setParameter('dayEnd', $dayEnd)
            ->setMaxResults(1)
            ->getQuery()
            ->getResult();

        return $result[0] ?? null;
    }

    /** @return ExceptionalClosure[] */
    private function getPartialClosures(\DateTimeImmutable $dayStart, \DateTimeImmutable $dayEnd): array
    {
        return $this->closureRepository->createQueryBuilder('c')
            ->where('c.isFullDay = false')
            ->andWhere('c.startDatetime < :dayEnd')
            ->andWhere('c.endDatetime > :dayStart')
            ->setParameter('dayStart', $dayStart)
            ->setParameter('dayEnd', $dayEnd)
            ->getQuery()
            ->getResult();
    }

    private function getActiveOpening(\DateTimeImmutable $dayStart, \DateTimeImmutable $dayEnd): ?ExceptionalOpening
    {
        $result = $this->openingRepository->createQueryBuilder('o')
            ->where('o.startDatetime <= :dayEnd')
            ->andWhere('o.endDatetime >= :dayStart')
            ->setParameter('dayStart', $dayStart)
            ->setParameter('dayEnd', $dayEnd)
            ->setMaxResults(1)
            ->getQuery()
            ->getResult();

        return $result[0] ?? null;
    }
}
