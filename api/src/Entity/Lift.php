<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use App\Controller\AvailableLiftsController;
use App\Repository\LiftRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Annotation\Groups;

#[ORM\Entity(repositoryClass: LiftRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(
            name: 'get_available',
            uriTemplate: '/lifts/available',
            controller: AvailableLiftsController::class,
            description: 'Trouve les ponts disponibles pour un créneau donné'
        ),
        new Get(),
        new GetCollection(), // Liste standard
    ],
    normalizationContext: ['groups' => ['lift:read']],
    denormalizationContext: ['groups' => ['lift:write']]
)]
class Lift
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['lift:read', 'reservation:read'])]
    private ?int $id = null;

    #[ORM\Column(length: 255)]
    #[Groups(['lift:read', 'lift:write', 'reservation:read'])]
    private ?string $name = null;

    #[ORM\Column(length: 50)]
    #[Groups(['lift:read', 'lift:write', 'reservation:read'])]
    private ?string $type = null; // '2_COLUMN' or '4_COLUMN'

    #[ORM\Column(options: ["default" => false])]
    #[Groups(['lift:read', 'lift:write'])]
    private ?bool $isUnderMaintenance = false;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(string $name): static
    {
        $this->name = $name;
        return $this;
    }

    public function getType(): ?string
    {
        return $this->type;
    }

    public function setType(string $type): static
    {
        $this->type = $type;
        return $this;
    }

    public function isUnderMaintenance(): ?bool
    {
        return $this->isUnderMaintenance;
    }

    public function setIsUnderMaintenance(bool $isUnderMaintenance): static
    {
        $this->isUnderMaintenance = $isUnderMaintenance;
        return $this;
    }
}