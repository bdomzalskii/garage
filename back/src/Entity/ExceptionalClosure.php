<?php

namespace App\Entity;

use App\Repository\ExceptionalClosureRepository;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: ExceptionalClosureRepository::class)]
class ExceptionalClosure
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    /** @phpstan-ignore property.unusedType */
    private ?int $id = null;

    #[ORM\Column]
    private \DateTimeImmutable $startDatetime;

    #[ORM\Column]
    private \DateTimeImmutable $endDatetime;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $reason = null;

    /**
     * true  = fermeture toute la journée (startDatetime/endDatetime = bornes de dates)
     * false = fermeture partielle (startDatetime/endDatetime contiennent date + heure exactes).
     */
    #[ORM\Column]
    private bool $isFullDay = true;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getStartDatetime(): \DateTimeImmutable
    {
        return $this->startDatetime;
    }

    public function setStartDatetime(\DateTimeImmutable $startDatetime): static
    {
        $this->startDatetime = $startDatetime;

        return $this;
    }

    public function getEndDatetime(): \DateTimeImmutable
    {
        return $this->endDatetime;
    }

    public function setEndDatetime(\DateTimeImmutable $endDatetime): static
    {
        $this->endDatetime = $endDatetime;

        return $this;
    }

    public function getReason(): ?string
    {
        return $this->reason;
    }

    public function setReason(?string $reason): static
    {
        $this->reason = $reason;

        return $this;
    }

    public function isFullDay(): bool
    {
        return $this->isFullDay;
    }

    public function setIsFullDay(bool $isFullDay): static
    {
        $this->isFullDay = $isFullDay;

        return $this;
    }
}
