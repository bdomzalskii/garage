<?php

namespace App\Controller\Admin;

use App\Repository\SettingRepository;
use App\Service\PricingService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/pricing')]
class PricingController extends AbstractController
{
    #[Route('', name: 'api_admin_pricing_get', methods: ['GET'])]
    public function get(PricingService $pricingService): JsonResponse
    {
        return $this->json([
            'hourlyRateNormal' => $pricingService->getRateNormal(),
            'hourlyRateSubscriber' => $pricingService->getRateSubscriber(),
            'subscriptionPriceCents' => $pricingService->getSubscriptionPriceCents(),
            'subscriptionPrice' => round($pricingService->getSubscriptionPriceCents() / 100, 2),
            'subscriptionDurationDays' => $pricingService->getSubscriptionDurationDays(),
        ]);
    }

    #[Route('', name: 'api_admin_pricing_update', methods: ['PUT'])]
    public function update(Request $request, SettingRepository $settingRepository): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        $allowed = [
            'hourlyRateNormal' => 'hourly_rate_normal',
            'hourlyRateSubscriber' => 'hourly_rate_subscriber',
            'subscriptionPriceCents' => 'subscription_price_cents',
            'subscriptionDurationDays' => 'subscription_duration_days',
        ];

        foreach ($allowed as $jsonKey => $dbKey) {
            if (isset($data[$jsonKey])) {
                $value = (int) $data[$jsonKey];
                if ($value <= 0) {
                    return $this->json(['message' => sprintf('La valeur de %s doit être positive.', $jsonKey)], Response::HTTP_BAD_REQUEST);
                }
                $settingRepository->set($dbKey, (string) $value);
            }
        }

        return $this->json(['message' => 'Tarifs mis à jour.']);
    }
}
