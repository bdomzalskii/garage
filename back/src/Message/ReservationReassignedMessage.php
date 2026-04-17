<?php

namespace App\Message;

final class ReservationReassignedMessage
{
    public function __construct(
        public readonly int $reservationId,
        public readonly string $oldBridgeName,
    ) {
    }
}
