<?php

namespace App\Message;

final class ReservationConfirmedMessage
{
    public function __construct(
        public readonly int $reservationId,
    ) {
    }
}
