<?php

namespace App\MessageHandler;

use App\Message\SubscriptionConfirmedMessage;
use App\Repository\SubscriptionRepository;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final class SubscriptionConfirmedHandler
{
    public function __construct(
        private readonly SubscriptionRepository $subscriptionRepository,
        private readonly MailerInterface $mailer,
    ) {
    }

    public function __invoke(SubscriptionConfirmedMessage $message): void
    {
        $subscription = $this->subscriptionRepository->find($message->subscriptionId);
        if (null === $subscription) {
            return;
        }

        $email = (new TemplatedEmail())
            ->to($subscription->getUser()->getEmail())
            ->subject('Votre abonnement annuel est activé')
            ->htmlTemplate('email/subscription_confirmed.html.twig')
            ->context(['subscription' => $subscription]);

        $this->mailer->send($email);
    }
}
