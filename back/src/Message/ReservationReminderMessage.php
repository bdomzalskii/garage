<?php

namespace App\Message;

final class ReservationReminderMessage
{
    public function __construct(
        public readonly int $reservationId,
    ) {
    }
}
