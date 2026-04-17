<?php

namespace App\MessageHandler;

use App\Message\SubscriptionExpiryNotification;
use App\Repository\SubscriptionRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class SubscriptionExpiryNotificationHandler
{
    public function __construct(
        private readonly SubscriptionRepository $subscriptionRepository,
        private readonly MailerInterface $mailer,
        #[Autowire(env: 'FRONTEND_URL')]
        private readonly string $frontendUrl,
    ) {
    }

    public function __invoke(SubscriptionExpiryNotification $message): void
    {
        $subscription = $this->subscriptionRepository->find($message->subscriptionId);
        if (null === $subscription) {
            return;
        }

        $user = $subscription->getUser();
        $renewUrl = sprintf('%s/dashboard/subscription', $this->frontendUrl);

        $email = (new TemplatedEmail())
            ->to($user->getEmail())
            ->subject('Votre abonnement expire bientôt')
            ->htmlTemplate('email/subscription_expiry_reminder.html.twig')
            ->context([
                'user' => $user,
                'expiresAt' => $subscription->getExpiresAt(),
                'renewUrl' => $renewUrl,
            ]);

        $this->mailer->send($email);
    }
}
