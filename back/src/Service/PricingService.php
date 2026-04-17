<?php

namespace App\Service;

use App\Entity\User;
use App\Repository\SettingRepository;

class PricingService
{
    private const int MIN_DURATION_MINUTES = 30;
    private const int SLOT_GRANULARITY_MINUTES = 15;

    public function __construct(
        private readonly SettingRepository $settingRepository,
        private readonly int $rateNormal,
        private readonly int $rateSubscriber,
        private readonly int $subscriptionPriceCents,
        private readonly int $subscriptionDurationDays,
    ) {
    }

    public function getHourlyRate(User $user): int
    {
        return $user->isSubscribed() ? $this->getRateSubscriber() : $this->getRateNormal();
    }

    public function getRateNormal(): int
    {
        return (int) ($this->settingRepository->get('hourly_rate_normal') ?? $this->rateNormal);
    }

    public function getRateSubscriber(): int
    {
        return (int) ($this->settingRepository->get('hourly_rate_subscriber') ?? $this->rateSubscriber);
    }

    public function getSubscriptionPriceCents(): int
    {
        return (int) ($this->settingRepository->get('subscription_price_cents') ?? $this->subscriptionPriceCents);
    }

    public function getSubscriptionDurationDays(): int
    {
        return (int) ($this->settingRepository->get('subscription_duration_days') ?? $this->subscriptionDurationDays);
    }

    public function getSubscriptionDurationModifier(): string
    {
        return sprintf('+%d days', $this->getSubscriptionDurationDays());
    }

    public function calculateTotalPrice(int $durationMinutes, int $hourlyRate): int
    {
        return (int) round(($durationMinutes / 60) * $hourlyRate * 100);
    }

    public function isValidDuration(int $durationMinutes): bool
    {
        return $durationMinutes >= self::MIN_DURATION_MINUTES
            && 0 === $durationMinutes % self::SLOT_GRANULARITY_MINUTES;
    }
}
