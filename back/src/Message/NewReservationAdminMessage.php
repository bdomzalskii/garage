<?php

namespace App\Message;

final class NewReservationAdminMessage
{
    public function __construct(
        public readonly int $reservationId,
    ) {
    }
}
