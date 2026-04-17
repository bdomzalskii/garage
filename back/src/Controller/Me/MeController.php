<?php

namespace App\Controller\Me;

use App\Entity\User;
use App\Service\PricingService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;

class MeController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly UserPasswordHasherInterface $passwordHasher,
        private readonly PricingService $pricingService,
    ) {
    }

    #[Route('/api/me', name: 'api_me_get', methods: ['GET'])]
    public function get(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        return $this->json($this->serialize($user));
    }

    #[Route('/api/me', name: 'api_me_update', methods: ['PUT'])]
    public function update(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        $data = json_decode($request->getContent(), true);

        if (isset($data['firstName'])) {
            $user->setFirstName($data['firstName']);
        }
        if (isset($data['lastName'])) {
            $user->setLastName($data['lastName']);
        }
        if (isset($data['phone'])) {
            $user->setPhone($data['phone']);
        }
        if (isset($data['address'])) {
            $user->setAddress($data['address']);
        }
        if (isset($data['city'])) {
            $user->setCity($data['city']);
        }
        if (isset($data['postalCode'])) {
            $user->setPostalCode($data['postalCode']);
        }
        if (isset($data['password'])) {
            $user->setPassword($this->passwordHasher->hashPassword($user, $data['password']));
        }

        $this->entityManager->flush();

        return $this->json($this->serialize($user));
    }

    #[Route('/api/me/subscription', name: 'api_me_subscription', methods: ['GET'])]
    public function subscription(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $activeSubscription = null;
        $now = new \DateTimeImmutable();

        foreach ($user->getSubscriptions() as $subscription) {
            if ($subscription->getExpiresAt() > $now) {
                $activeSubscription = $subscription;
                break;
            }
        }

        if (null === $activeSubscription) {
            return $this->json(['subscribed' => false]);
        }

        return $this->json([
            'subscribed' => true,
            'startedAt' => $activeSubscription->getStartedAt()->format(\DateTimeInterface::ATOM),
            'expiresAt' => $activeSubscription->getExpiresAt()->format(\DateTimeInterface::ATOM),
        ]);
    }

    #[Route('/api/me/reservations', name: 'api_me_reservations', methods: ['GET'])]
    public function reservations(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $reservations = [];
        foreach ($user->getReservations() as $reservation) {
            $reservations[] = [
                'id' => $reservation->getId(),
                'bridge' => [
                    'id' => $reservation->getBridge()->getId(),
                    'name' => $reservation->getBridge()->getName(),
                    'type' => $reservation->getBridge()->getType()->value,
                ],
                'startDatetime' => $reservation->getStartDatetime()->format(\DateTimeInterface::ATOM),
                'endDatetime' => $reservation->getEndDatetime()->format(\DateTimeInterface::ATOM),
                'durationMinutes' => $reservation->getDurationInMinutes(),
                'status' => $reservation->getStatus()->value,
                'hourlyRate' => $reservation->getHourlyRate(),
                'totalPrice' => round($reservation->getTotalPrice() / 100, 2),
                'interventions' => array_map(fn ($i) => [
                    'id' => $i->getId(),
                    'name' => $i->getName(),
                ], $reservation->getInterventions()->toArray()),
                'vehicle' => null !== $reservation->getVehicle() ? [
                    'id' => $reservation->getVehicle()->getId(),
                    'brand' => $reservation->getVehicle()->getBrand(),
                    'model' => $reservation->getVehicle()->getModel(),
                    'licensePlate' => $reservation->getVehicle()->getLicensePlate(),
                ] : null,
                'createdAt' => $reservation->getCreatedAt()->format(\DateTimeInterface::ATOM),
            ];
        }

        return $this->json($reservations);
    }

    #[Route('/api/me/payments', name: 'api_me_payments', methods: ['GET'])]
    public function payments(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        $payments = [];

        foreach ($user->getReservations() as $r) {
            if (null === $r->getStripePaymentId() && null === $r->getStripePaymentIntentId()) {
                continue;
            }
            $payments[] = [
                'type' => 'reservation',
                'id' => $r->getId(),
                'amount' => round($r->getTotalPrice() / 100, 2),
                'status' => $r->getStatus()->value,
                'date' => $r->getCreatedAt()->format(\DateTimeInterface::ATOM),
                'label' => sprintf('%s — %s',
                    $r->getBridge()->getName(),
                    $r->getStartDatetime()->format('d/m/Y H:i'),
                ),
            ];
        }

        foreach ($user->getSubscriptions() as $s) {
            $payments[] = [
                'type' => 'subscription',
                'id' => $s->getId(),
                'amount' => round($s->getPricePaid() / 100, 2),
                'status' => 'paid',
                'date' => $s->getStartedAt()->format(\DateTimeInterface::ATOM),
                'label' => sprintf('Abonnement annuel (jusqu\'au %s)', $s->getExpiresAt()->format('d/m/Y')),
            ];
        }

        usort($payments, fn ($a, $b) => strcmp($b['date'], $a['date']));

        return $this->json($payments);
    }

    /** @return array<string, mixed> */
    private function serialize(User $user): array
    {
        return [
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'firstName' => $user->getFirstName(),
            'lastName' => $user->getLastName(),
            'phone' => $user->getPhone(),
            'address' => $user->getAddress(),
            'city' => $user->getCity(),
            'postalCode' => $user->getPostalCode(),
            'isActive' => $user->isActive(),
            'isSubscribed' => $user->isSubscribed(),
            'hourlyRate' => $this->pricingService->getHourlyRate($user),
            'createdAt' => $user->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ];
    }
}
