<?php

namespace App\Entity;

use App\Repository\StripeEventRepository;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: StripeEventRepository::class)]
#[ORM\Table(name: 'stripe_event')]
class StripeEvent
{
    #[ORM\Id]
    #[ORM\Column(length: 255)]
    private string $eventId;

    #[ORM\Column(length: 100)]
    private string $type;

    #[ORM\Column]
    private \DateTimeImmutable $processedAt;

    public function __construct(string $eventId, string $type)
    {
        $this->eventId = $eventId;
        $this->type = $type;
        $this->processedAt = new \DateTimeImmutable();
    }

    public function getEventId(): string
    {
        return $this->eventId;
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function getProcessedAt(): \DateTimeImmutable
    {
        return $this->processedAt;
    }
}
