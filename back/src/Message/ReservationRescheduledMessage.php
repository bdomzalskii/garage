<?php

namespace App\Message;

final class ReservationRescheduledMessage
{
    public function __construct(
        public readonly int $reservationId,
        public readonly string $oldStartDatetime,
        public readonly string $oldBridgeName,
    ) {
    }
}
