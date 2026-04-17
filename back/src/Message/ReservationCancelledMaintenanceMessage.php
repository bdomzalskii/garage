<?php

namespace App\Message;

final class ReservationCancelledMaintenanceMessage
{
    public function __construct(
        public readonly int $userId,
        public readonly string $userEmail,
        public readonly string $userFirstName,
        public readonly string $bridgeName,
        public readonly string $startDatetime,
        public readonly string $endDatetime,
    ) {
    }
}
