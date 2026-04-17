<?php

namespace App\Controller\Auth;

use App\Entity\User;
use App\Message\PasswordResetMessage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

class ForgotPasswordController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly MessageBusInterface $bus,
        #[Autowire(service: 'limiter.auth_forgot_password')]
        private readonly RateLimiterFactory $authForgotPasswordLimiter,
    ) {
    }

    #[Route('/api/auth/forgot-password', name: 'api_auth_forgot_password', methods: ['POST'])]
    public function __invoke(Request $request): JsonResponse
    {
        $limiter = $this->authForgotPasswordLimiter->create($request->getClientIp() ?? 'unknown');
        if (!$limiter->consume()->isAccepted()) {
            return $this->json(['message' => 'Trop de tentatives. Réessayez dans une minute.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $data = json_decode($request->getContent(), true);
        $email = $data['email'] ?? null;

        if (null === $email) {
            return $this->json(['message' => 'Le champ email est obligatoire.'], Response::HTTP_BAD_REQUEST);
        }

        $user = $this->entityManager->getRepository(User::class)->findOneBy(['email' => $email]);

        if (null !== $user) {
            $token = bin2hex(random_bytes(32));
            $user->setResetToken($token);
            $user->setResetTokenExpiresAt(new \DateTimeImmutable('+1 hour'));
            $this->entityManager->flush();

            $this->bus->dispatch(new PasswordResetMessage($user->getId()));
        }

        // Toujours 200 pour ne pas révéler l'existence d'un compte
        return $this->json(['message' => 'Si un compte existe avec cette adresse, un email a été envoyé.']);
    }
}
