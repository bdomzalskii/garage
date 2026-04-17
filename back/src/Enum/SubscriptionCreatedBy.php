<?php

namespace App\Enum;

enum SubscriptionCreatedBy: string
{
    case SELF = 'self';
    case ADMIN = 'admin';
}
