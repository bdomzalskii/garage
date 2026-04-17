<?php

namespace App\Controller;

use App\Service\PricingService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

class PricingController extends AbstractController
{
    #[Route('/api/pricing', name: 'api_pricing', methods: ['GET'])]
    public function __invoke(PricingService $pricingService): JsonResponse
    {
        return $this->json([
            'hourlyRateNormal' => $pricingService->getRateNormal(),
            'hourlyRateSubscriber' => $pricingService->getRateSubscriber(),
            'subscriptionPriceCents' => $pricingService->getSubscriptionPriceCents(),
            'subscriptionPrice' => round($pricingService->getSubscriptionPriceCents() / 100, 2),
            'subscriptionDurationDays' => $pricingService->getSubscriptionDurationDays(),
        ]);
    }
}
