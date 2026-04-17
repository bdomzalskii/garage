<?php

namespace App\Controller\Admin;

use App\Enum\ReservationStatus;
use App\Repository\BridgeRepository;
use App\Service\GarageScheduleService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin')]
class DashboardController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly BridgeRepository $bridgeRepository,
        private readonly GarageScheduleService $scheduleService,
    ) {
    }

    #[Route('/dashboard', name: 'api_admin_dashboard', methods: ['GET'])]
    public function __invoke(Request $request): JsonResponse
    {
        $now = new \DateTimeImmutable();
        $monthStart = $now->modify('first day of this month')->setTime(0, 0, 0);
        $monthEnd = $now->modify('last day of this month')->setTime(23, 59, 59);

        $revenueResult = $this->entityManager->createQuery(
            'SELECT SUM(r.totalPrice) FROM App\Entity\Reservation r
             WHERE r.status IN (:statuses)
             AND r.startDatetime BETWEEN :start AND :end'
        )
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::COMPLETED])
            ->setParameter('start', $monthStart)
            ->setParameter('end', $monthEnd)
            ->getSingleScalarResult();

        $totalMinutesResult = $this->entityManager->createQuery(
            'SELECT r.startDatetime, r.endDatetime FROM App\Entity\Reservation r
             WHERE r.status IN (:statuses)
             AND r.startDatetime BETWEEN :start AND :end'
        )
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::COMPLETED])
            ->setParameter('start', $monthStart)
            ->setParameter('end', $monthEnd)
            ->getResult();

        $totalReservedMinutes = 0;
        foreach ($totalMinutesResult as $row) {
            /** @var \DateTimeImmutable $rowStart */
            $rowStart = $row['startDatetime'];
            /** @var \DateTimeImmutable $rowEnd */
            $rowEnd = $row['endDatetime'];
            $totalReservedMinutes += ($rowEnd->getTimestamp() - $rowStart->getTimestamp()) / 60;
        }

        $bridgeCount = $this->bridgeRepository->count([]);
        $daysInMonth = (int) $now->format('t');
        $year = (int) $now->format('Y');
        $month = (int) $now->format('m');
        $totalOpenMinutes = 0;
        for ($day = 1; $day <= $daysInMonth; ++$day) {
            $date = \DateTimeImmutable::createFromFormat('Y-m-d', sprintf('%04d-%02d-%02d', $year, $month, $day));
            $opening = $this->scheduleService->getOpeningForDate($date);
            foreach ($opening['windows'] as $window) {
                $totalOpenMinutes += ($window['closeTime']->getTimestamp() - $window['openTime']->getTimestamp()) / 60;
            }
        }
        $totalAvailableMinutes = $bridgeCount * $totalOpenMinutes;
        $occupancyRate = $totalAvailableMinutes > 0
            ? round(($totalReservedMinutes / $totalAvailableMinutes) * 100, 1)
            : 0;

        $limit = max(1, min(50, (int) $request->query->get('limit', 10)));

        $upcomingReservations = $this->entityManager->createQuery(
            'SELECT r, u, b FROM App\Entity\Reservation r
             JOIN r.user u
             JOIN r.bridge b
             WHERE r.status = :status
             AND r.startDatetime > :now
             ORDER BY r.startDatetime ASC'
        )
            ->setParameter('status', ReservationStatus::CONFIRMED)
            ->setParameter('now', $now)
            ->setMaxResults($limit)
            ->getResult();

        $newUsersThisMonth = $this->entityManager->createQuery(
            'SELECT COUNT(u.id) FROM App\Entity\User u WHERE u.createdAt BETWEEN :start AND :end'
        )
            ->setParameter('start', $monthStart)
            ->setParameter('end', $monthEnd)
            ->getSingleScalarResult();

        // Revenue by bridge
        $revenueByBridgeRows = $this->entityManager->createQuery(
            'SELECT b.id, b.name, SUM(r.totalPrice) as revenue, COUNT(r.id) as count
             FROM App\Entity\Reservation r
             JOIN r.bridge b
             WHERE r.status IN (:statuses)
             AND r.startDatetime BETWEEN :start AND :end
             GROUP BY b.id, b.name
             ORDER BY revenue DESC'
        )
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::COMPLETED])
            ->setParameter('start', $monthStart)
            ->setParameter('end', $monthEnd)
            ->getResult();

        $revenueByBridge = array_map(fn ($row) => [
            'bridgeId' => $row['id'],
            'bridgeName' => $row['name'],
            'revenue' => round((int) $row['revenue'] / 100, 2),
            'count' => (int) $row['count'],
        ], $revenueByBridgeRows);

        // Reservations by day of week (1=Monday … 7=Sunday)
        $conn = $this->entityManager->getConnection();
        $byDayRows = $conn->executeQuery(
            'SELECT DAYOFWEEK(r.start_datetime) as dow, COUNT(r.id) as count
             FROM reservation r
             WHERE r.status IN (:statuses)
             AND r.start_datetime BETWEEN :start AND :end
             GROUP BY dow
             ORDER BY dow',
            [
                'statuses' => [ReservationStatus::CONFIRMED->value, ReservationStatus::COMPLETED->value],
                'start' => $monthStart->format('Y-m-d H:i:s'),
                'end' => $monthEnd->format('Y-m-d H:i:s'),
            ],
            [
                'statuses' => \Doctrine\DBAL\ArrayParameterType::STRING,
            ],
        )->fetchAllAssociative();

        // DAYOFWEEK: 1=Sunday … 7=Saturday → convert to 1=Monday … 7=Sunday
        $dayNames = [1 => 'Lundi', 2 => 'Mardi', 3 => 'Mercredi', 4 => 'Jeudi', 5 => 'Vendredi', 6 => 'Samedi', 7 => 'Dimanche'];
        $reservationsByDay = [];
        foreach ($byDayRows as $row) {
            $mysqlDow = (int) $row['dow']; // 1=Sun, 2=Mon, …, 7=Sat
            $isoDow = 1 === $mysqlDow ? 7 : $mysqlDow - 1;
            $reservationsByDay[] = [
                'day' => $dayNames[$isoDow],
                'dayOfWeek' => $isoDow,
                'count' => (int) $row['count'],
            ];
        }
        usort($reservationsByDay, fn ($a, $b) => $a['dayOfWeek'] <=> $b['dayOfWeek']);

        // Top clients
        $topClientsRows = $this->entityManager->createQuery(
            'SELECT u.id, u.firstName, u.lastName, u.email, COUNT(r.id) as count, SUM(r.totalPrice) as revenue
             FROM App\Entity\Reservation r
             JOIN r.user u
             WHERE r.status IN (:statuses)
             AND r.startDatetime BETWEEN :start AND :end
             GROUP BY u.id, u.firstName, u.lastName, u.email
             ORDER BY revenue DESC'
        )
            ->setParameter('statuses', [ReservationStatus::CONFIRMED, ReservationStatus::COMPLETED])
            ->setParameter('start', $monthStart)
            ->setParameter('end', $monthEnd)
            ->setMaxResults(10)
            ->getResult();

        $topClients = array_map(fn ($row) => [
            'userId' => $row['id'],
            'name' => $row['firstName'].' '.$row['lastName'],
            'email' => $row['email'],
            'reservations' => (int) $row['count'],
            'revenue' => round((int) $row['revenue'] / 100, 2),
        ], $topClientsRows);

        return $this->json([
            'monthlyRevenue' => round((int) ($revenueResult ?? 0) / 100, 2),
            'occupancyRate' => $occupancyRate,
            'newUsersThisMonth' => (int) $newUsersThisMonth,
            'revenueByBridge' => $revenueByBridge,
            'reservationsByDay' => $reservationsByDay,
            'topClients' => $topClients,
            'upcomingReservations' => array_map(fn ($r) => [
                'id' => $r->getId(),
                'status' => $r->getStatus()->value,
                'user' => [
                    'id' => $r->getUser()->getId(),
                    'email' => $r->getUser()->getEmail(),
                    'firstName' => $r->getUser()->getFirstName(),
                    'lastName' => $r->getUser()->getLastName(),
                ],
                'bridge' => [
                    'id' => $r->getBridge()->getId(),
                    'name' => $r->getBridge()->getName(),
                    'type' => $r->getBridge()->getType()->value,
                ],
                'startDatetime' => $r->getStartDatetime()->format(\DateTimeInterface::ATOM),
                'endDatetime' => $r->getEndDatetime()->format(\DateTimeInterface::ATOM),
                'durationMinutes' => $r->getDurationInMinutes(),
                'hourlyRate' => $r->getHourlyRate(),
                'totalPrice' => round($r->getTotalPrice() / 100, 2),
                'createdAt' => $r->getCreatedAt()->format(\DateTimeInterface::ATOM),
            ], $upcomingReservations),
        ]);
    }
}
