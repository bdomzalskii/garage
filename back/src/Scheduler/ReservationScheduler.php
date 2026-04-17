<?php

namespace App\Scheduler;

use Symfony\Component\Scheduler\Attribute\AsSchedule;
use Symfony\Component\Scheduler\RecurringMessage;
use Symfony\Component\Scheduler\Schedule;
use Symfony\Component\Scheduler\ScheduleProviderInterface;

#[AsSchedule('reservation')]
final class ReservationScheduler implements ScheduleProviderInterface
{
    public function getSchedule(): Schedule
    {
        return (new Schedule())
            ->add(
                RecurringMessage::every('1 minute', new Message\ExpirePendingReservationsMessage()),
                RecurringMessage::every('5 minutes', new Message\SendRemindersMessage()),
                RecurringMessage::every('5 minutes', new Message\CompleteReservationsMessage()),
                RecurringMessage::every('1 hour', new Message\SubscriptionExpiryReminderMessage()),
                RecurringMessage::every('5 minutes', new Message\SendGiftCardEmailsMessage()),
                RecurringMessage::every('1 hour', new Message\ExpireGiftCardsMessage()),
            );
    }
}
