<?php

namespace App\Controller\Admin;

use App\Entity\Subscription;
use App\Enum\SubscriptionCreatedBy;
use App\Message\SubscriptionConfirmedMessage;
use App\Repository\UserRepository;
use App\Service\PricingService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/users')]
class UserController extends AbstractController
{
    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
        private readonly PricingService $pricingService,
    ) {
    }

    #[Route('', name: 'api_admin_users_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $page = max(1, (int) $request->query->get('page', 1));
        $limit = min(100, max(1, (int) $request->query->get('limit', 20)));

        $result = $this->userRepository->findPaginated(
            page: $page,
            limit: $limit,
            search: $request->query->get('search'),
        );

        return $this->json([
            'items' => array_map(fn ($u) => $this->serialize($u), $result['items']),
            'total' => $result['total'],
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    #[Route('/{id}', name: 'api_admin_users_get', methods: ['GET'])]
    public function get(int $id): JsonResponse
    {
        $user = $this->userRepository->find($id);
        if (null === $user) {
            return $this->json(['message' => 'Utilisateur introuvable.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json($this->serialize($user));
    }

    #[Route('/{id}/activate', name: 'api_admin_users_activate', methods: ['PATCH'])]
    public function activate(int $id): JsonResponse
    {
        $user = $this->userRepository->find($id);
        if (null === $user) {
            return $this->json(['message' => 'Utilisateur introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $user->setIsActive(true);
        $this->entityManager->flush();

        return $this->json($this->serialize($user));
    }

    #[Route('/{id}/deactivate', name: 'api_admin_users_deactivate', methods: ['PATCH'])]
    public function deactivate(int $id): JsonResponse
    {
        $user = $this->userRepository->find($id);
        if (null === $user) {
            return $this->json(['message' => 'Utilisateur introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $user->setIsActive(false);
        $this->entityManager->flush();

        return $this->json($this->serialize($user));
    }

    #[Route('/{id}/subscription', name: 'api_admin_users_add_subscription', methods: ['POST'])]
    public function addSubscription(int $id, Request $request): JsonResponse
    {
        $user = $this->userRepository->find($id);
        if (null === $user) {
            return $this->json(['message' => 'Utilisateur introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $now = new \DateTimeImmutable();

        $subscription = new Subscription();
        $subscription->setUser($user);
        $subscription->setStartedAt($now);
        $subscription->setExpiresAt($now->modify($this->pricingService->getSubscriptionDurationModifier()));
        $subscription->setPricePaid($this->pricingService->getSubscriptionPriceCents());
        $subscription->setCreatedBy(SubscriptionCreatedBy::ADMIN);

        $this->entityManager->persist($subscription);
        $this->entityManager->flush();

        $this->bus->dispatch(new SubscriptionConfirmedMessage($subscription->getId()));

        return $this->json([
            'id' => $subscription->getId(),
            'startedAt' => $subscription->getStartedAt()->format(\DateTimeInterface::ATOM),
            'expiresAt' => $subscription->getExpiresAt()->format(\DateTimeInterface::ATOM),
            'createdBy' => $subscription->getCreatedBy()->value,
        ], Response::HTTP_CREATED);
    }

    /** @return array<string, mixed> */
    private function serialize(\App\Entity\User $user): array
    {
        $now = new \DateTimeImmutable();
        $activeSubscription = null;

        foreach ($user->getSubscriptions() as $subscription) {
            if ($subscription->getExpiresAt() > $now) {
                $activeSubscription = $subscription;
                break;
            }
        }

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
            'isSubscribed' => null !== $activeSubscription,
            'subscriptionExpiresAt' => $activeSubscription?->getExpiresAt()->format(\DateTimeInterface::ATOM),
            'createdAt' => $user->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ];
    }
}
