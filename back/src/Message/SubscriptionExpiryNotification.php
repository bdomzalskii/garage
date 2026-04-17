<?php

namespace App\Message;

final class SubscriptionExpiryNotification
{
    public function __construct(
        public readonly int $subscriptionId,
    ) {
    }
}
