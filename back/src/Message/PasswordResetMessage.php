<?php

namespace App\Message;

final class PasswordResetMessage
{
    public function __construct(
        public readonly int $userId,
    ) {
    }
}
