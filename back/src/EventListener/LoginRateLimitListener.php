<?php

namespace App\EventListener;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\RateLimiter\RateLimiterFactory;

#[AsEventListener(event: 'kernel.request', priority: 10)]
class LoginRateLimitListener
{
    public function __construct(
        #[Autowire(service: 'limiter.auth_login')]
        private readonly RateLimiterFactory $authLoginLimiter,
    ) {
    }

    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();

        if ('/api/auth/login' !== $request->getPathInfo() || 'POST' !== $request->getMethod()) {
            return;
        }

        $limiter = $this->authLoginLimiter->create($request->getClientIp() ?? 'unknown');
        if (!$limiter->consume()->isAccepted()) {
            $event->setResponse(new JsonResponse(
                ['message' => 'Trop de tentatives. Réessayez dans une minute.'],
                Response::HTTP_TOO_MANY_REQUESTS,
            ));
        }
    }
}
