<?php

namespace App\Message;

final class GiftCardGiftMessage
{
    public function __construct(
        public readonly int $giftCardId,
    ) {
    }
}
