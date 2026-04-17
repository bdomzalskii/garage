<?php

namespace App\Entity;

use App\Enum\InterventionDifficulty;
use App\Repository\InterventionRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: InterventionRepository::class)]
class Intervention
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    /** @phpstan-ignore property.unusedType */
    private ?int $id = null;

    #[ORM\Column(length: 150)]
    private string $name;

    #[ORM\Column(type: 'text', nullable: true)]
    private ?string $description = null;

    /** Duration in minutes */
    #[ORM\Column(nullable: true)]
    private ?int $estimatedDuration = null;

    #[ORM\Column(enumType: InterventionDifficulty::class, nullable: true)]
    private ?InterventionDifficulty $difficulty = null;

    /** @var Collection<int, Equipment> */
    #[ORM\ManyToMany(targetEntity: Equipment::class, inversedBy: 'interventions')]
    private Collection $equipments;

    /** @var Collection<int, Reservation> */
    #[ORM\ManyToMany(mappedBy: 'interventions', targetEntity: Reservation::class)]
    private Collection $reservations;

    public function __construct()
    {
        $this->equipments = new ArrayCollection();
        $this->reservations = new ArrayCollection();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): static
    {
        $this->description = $description;

        return $this;
    }

    public function getEstimatedDuration(): ?int
    {
        return $this->estimatedDuration;
    }

    public function setEstimatedDuration(?int $estimatedDuration): static
    {
        $this->estimatedDuration = $estimatedDuration;

        return $this;
    }

    public function getDifficulty(): ?InterventionDifficulty
    {
        return $this->difficulty;
    }

    public function setDifficulty(?InterventionDifficulty $difficulty): static
    {
        $this->difficulty = $difficulty;

        return $this;
    }

    /** @return Collection<int, Equipment> */
    public function getEquipments(): Collection
    {
        return $this->equipments;
    }

    public function addEquipment(Equipment $equipment): static
    {
        if (!$this->equipments->contains($equipment)) {
            $this->equipments->add($equipment);
        }

        return $this;
    }

    public function removeEquipment(Equipment $equipment): static
    {
        $this->equipments->removeElement($equipment);

        return $this;
    }

    /** @return Collection<int, Reservation> */
    public function getReservations(): Collection
    {
        return $this->reservations;
    }
}
