<?php

namespace App\Controller\Auth;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

class LoginController extends AbstractController
{
    /**
     * This route is handled by the Lexik JWT firewall.
     * It exists only to generate the route name/URL.
     */
    #[Route('/api/auth/login', name: 'api_auth_login', methods: ['POST'])]
    public function __invoke(): JsonResponse
    {
        // Handled by lexik_jwt_authentication
        throw new \LogicException('This should not be reached.');
    }
}
