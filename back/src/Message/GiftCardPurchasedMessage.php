<?php

namespace App\Message;

final class GiftCardPurchasedMessage
{
    public function __construct(
        public readonly int $giftCardId,
    ) {
    }
}
