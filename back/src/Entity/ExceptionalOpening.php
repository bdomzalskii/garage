<?php

namespace App\Entity;

use App\Repository\ExceptionalOpeningRepository;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: ExceptionalOpeningRepository::class)]
class ExceptionalOpening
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

    /** Début de la pause déjeuner (null = pas de pause) */
    #[ORM\Column(type: 'time', nullable: true)]
    private ?\DateTimeInterface $breakStartTime = null;

    /** Fin de la pause déjeuner (null = pas de pause) */
    #[ORM\Column(type: 'time', nullable: true)]
    private ?\DateTimeInterface $breakEndTime = null;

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

    public function getBreakStartTime(): ?\DateTimeInterface
    {
        return $this->breakStartTime;
    }

    public function setBreakStartTime(?\DateTimeInterface $breakStartTime): static
    {
        $this->breakStartTime = $breakStartTime;

        return $this;
    }

    public function getBreakEndTime(): ?\DateTimeInterface
    {
        return $this->breakEndTime;
    }

    public function setBreakEndTime(?\DateTimeInterface $breakEndTime): static
    {
        $this->breakEndTime = $breakEndTime;

        return $this;
    }

    public function hasBreak(): bool
    {
        return null !== $this->breakStartTime && null !== $this->breakEndTime;
    }
}
