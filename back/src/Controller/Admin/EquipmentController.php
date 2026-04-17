<?php

namespace App\Controller\Admin;

use App\Entity\Equipment;
use App\Enum\EquipmentType;
use App\Repository\EquipmentRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/equipment')]
class EquipmentController extends AbstractController
{
    public function __construct(
        private readonly EquipmentRepository $equipmentRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('', name: 'api_admin_equipment_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json(array_map(
            fn ($e) => $this->serialize($e),
            $this->equipmentRepository->findBy([], ['name' => 'ASC'])
        ));
    }

    #[Route('', name: 'api_admin_equipment_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        if (!isset($data['name'], $data['type'])) {
            return $this->json(['message' => 'Les champs name et type sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $type = EquipmentType::tryFrom($data['type']);
        if (null === $type) {
            return $this->json(['message' => 'Type invalide. Valeurs acceptées : tool, machine.'], Response::HTTP_BAD_REQUEST);
        }

        $equipment = new Equipment();
        $equipment->setName($data['name']);
        $equipment->setType($type);
        $equipment->setDescription($data['description'] ?? null);
        $equipment->setQuantity($data['quantity'] ?? 1);

        $this->entityManager->persist($equipment);
        $this->entityManager->flush();

        return $this->json($this->serialize($equipment), Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_admin_equipment_update', methods: ['PUT'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $equipment = $this->equipmentRepository->find($id);
        if (null === $equipment) {
            return $this->json(['message' => 'Équipement introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['name'])) {
            $equipment->setName($data['name']);
        }
        if (isset($data['type'])) {
            $type = EquipmentType::tryFrom($data['type']);
            if (null === $type) {
                return $this->json(['message' => 'Type invalide.'], Response::HTTP_BAD_REQUEST);
            }
            $equipment->setType($type);
        }
        if (array_key_exists('description', $data)) {
            $equipment->setDescription($data['description']);
        }
        if (isset($data['quantity'])) {
            $equipment->setQuantity((int) $data['quantity']);
        }

        $this->entityManager->flush();

        return $this->json($this->serialize($equipment));
    }

    #[Route('/{id}', name: 'api_admin_equipment_delete', methods: ['DELETE'])]
    public function delete(int $id): JsonResponse
    {
        $equipment = $this->equipmentRepository->find($id);
        if (null === $equipment) {
            return $this->json(['message' => 'Équipement introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($equipment);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    /** @return array<string, mixed> */
    private function serialize(Equipment $equipment): array
    {
        return [
            'id' => $equipment->getId(),
            'name' => $equipment->getName(),
            'type' => $equipment->getType()->value,
            'description' => $equipment->getDescription(),
            'quantity' => $equipment->getQuantity(),
            'photo' => $equipment->getPhoto(),
        ];
    }
}
