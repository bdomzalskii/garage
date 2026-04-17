<?php

namespace App\Message;

final class SubscriptionConfirmedMessage
{
    public function __construct(
        public readonly int $subscriptionId,
    ) {
    }
}
