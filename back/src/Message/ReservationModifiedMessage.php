<?php

namespace App\Message;

final class ReservationModifiedMessage
{
    public function __construct(
        public readonly int $reservationId,
    ) {
    }
}
