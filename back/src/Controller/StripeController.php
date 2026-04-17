<?php

namespace App\Controller;

use App\Entity\User;
use App\Service\StripeService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

class StripeController extends AbstractController
{
    public function __construct(
        private readonly StripeService $stripeService,
    ) {
    }

    #[Route('/api/stripe/customer-session', name: 'api_stripe_customer_session', methods: ['GET'])]
    public function customerSession(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        if (null === $user->getStripeCustomerId()) {
            return $this->json(['message' => 'Aucun profil de paiement associé.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json([
            'clientSecret' => $this->stripeService->createCustomerSession($user->getStripeCustomerId()),
        ]);
    }

    #[Route('/api/payment-methods', name: 'api_payment_methods_list', methods: ['GET'])]
    public function listPaymentMethods(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        if (null === $user->getStripeCustomerId()) {
            return $this->json([]);
        }

        return $this->json($this->stripeService->listPaymentMethods($user->getStripeCustomerId()));
    }

    #[Route('/api/payment-methods/{paymentMethodId}', name: 'api_payment_methods_delete', methods: ['DELETE'])]
    #[IsGranted('ROLE_USER')]
    public function deletePaymentMethod(string $paymentMethodId): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        if (null === $user->getStripeCustomerId()) {
            return $this->json(['message' => 'Aucun profil de paiement associé.'], Response::HTTP_NOT_FOUND);
        }

        // Verify the payment method belongs to this customer before detaching
        $methods = $this->stripeService->listPaymentMethods($user->getStripeCustomerId());
        $ids = array_column($methods, 'id');

        if (!in_array($paymentMethodId, $ids, true)) {
            return $this->json(['message' => 'Moyen de paiement introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->stripeService->detachPaymentMethod($paymentMethodId);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }
}
