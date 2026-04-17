<?php

namespace App\Entity;

use App\Repository\GarageScheduleRepository;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: GarageScheduleRepository::class)]
#[ORM\UniqueConstraint(name: 'unique_day_of_week', columns: ['day_of_week'])]
class GarageSchedule
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    /** @phpstan-ignore property.unusedType */
    private ?int $id = null;

    /** 0 = Monday, 6 = Sunday */
    #[ORM\Column(type: 'smallint')]
    private int $dayOfWeek;

    #[ORM\Column]
    private bool $isOpen = true;

    #[ORM\Column(type: 'time', nullable: true)]
    private ?\DateTimeInterface $openTime = null;

    #[ORM\Column(type: 'time', nullable: true)]
    private ?\DateTimeInterface $closeTime = null;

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

    public function getDayOfWeek(): int
    {
        return $this->dayOfWeek;
    }

    public function setDayOfWeek(int $dayOfWeek): static
    {
        $this->dayOfWeek = $dayOfWeek;

        return $this;
    }

    public function isOpen(): bool
    {
        return $this->isOpen;
    }

    public function setIsOpen(bool $isOpen): static
    {
        $this->isOpen = $isOpen;

        return $this;
    }

    public function getOpenTime(): ?\DateTimeInterface
    {
        return $this->openTime;
    }

    public function setOpenTime(?\DateTimeInterface $openTime): static
    {
        $this->openTime = $openTime;

        return $this;
    }

    public function getCloseTime(): ?\DateTimeInterface
    {
        return $this->closeTime;
    }

    public function setCloseTime(?\DateTimeInterface $closeTime): static
    {
        $this->closeTime = $closeTime;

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
