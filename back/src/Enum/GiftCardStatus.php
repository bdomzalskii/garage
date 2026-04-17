<?php

namespace App\Enum;

enum GiftCardStatus: string
{
    case PENDING_PAYMENT = 'pending_payment';
    case ACTIVE = 'active';
    case USED = 'used';
    case EXPIRED = 'expired';
    case DISABLED = 'disabled';
}
