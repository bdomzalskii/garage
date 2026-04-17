<?php

namespace App\Controller\Admin;

use App\Entity\Intervention;
use App\Enum\InterventionDifficulty;
use App\Repository\EquipmentRepository;
use App\Repository\InterventionRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/interventions')]
class InterventionController extends AbstractController
{
    public function __construct(
        private readonly InterventionRepository $interventionRepository,
        private readonly EquipmentRepository $equipmentRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('', name: 'api_admin_interventions_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json(array_map(
            fn ($i) => $this->serialize($i),
            $this->interventionRepository->findBy([], ['name' => 'ASC'])
        ));
    }

    #[Route('', name: 'api_admin_interventions_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        if (!isset($data['name'])) {
            return $this->json(['message' => 'Le champ name est obligatoire.'], Response::HTTP_BAD_REQUEST);
        }

        $intervention = new Intervention();
        $intervention->setName($data['name']);
        $intervention->setDescription($data['description'] ?? null);
        $intervention->setEstimatedDuration(isset($data['estimatedDuration']) ? (int) $data['estimatedDuration'] : null);

        if (isset($data['difficulty'])) {
            $difficulty = InterventionDifficulty::tryFrom($data['difficulty']);
            if (null === $difficulty) {
                return $this->json(['message' => 'Difficulté invalide. Valeurs acceptées : easy, medium, hard.'], Response::HTTP_BAD_REQUEST);
            }
            $intervention->setDifficulty($difficulty);
        }

        $this->entityManager->persist($intervention);
        $this->entityManager->flush();

        return $this->json($this->serialize($intervention), Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_admin_interventions_update', methods: ['PUT'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $intervention = $this->interventionRepository->find($id);
        if (null === $intervention) {
            return $this->json(['message' => 'Intervention introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['name'])) {
            $intervention->setName($data['name']);
        }
        if (array_key_exists('description', $data)) {
            $intervention->setDescription($data['description']);
        }
        if (array_key_exists('estimatedDuration', $data)) {
            $intervention->setEstimatedDuration(null !== $data['estimatedDuration'] ? (int) $data['estimatedDuration'] : null);
        }
        if (isset($data['difficulty'])) {
            $difficulty = InterventionDifficulty::tryFrom($data['difficulty']);
            if (null === $difficulty) {
                return $this->json(['message' => 'Difficulté invalide.'], Response::HTTP_BAD_REQUEST);
            }
            $intervention->setDifficulty($difficulty);
        }

        $this->entityManager->flush();

        return $this->json($this->serialize($intervention));
    }

    #[Route('/{id}', name: 'api_admin_interventions_delete', methods: ['DELETE'])]
    public function delete(int $id): JsonResponse
    {
        $intervention = $this->interventionRepository->find($id);
        if (null === $intervention) {
            return $this->json(['message' => 'Intervention introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($intervention);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/equipment/{equipmentId}', name: 'api_admin_interventions_add_equipment', methods: ['POST'])]
    public function addEquipment(int $id, int $equipmentId): JsonResponse
    {
        $intervention = $this->interventionRepository->find($id);
        if (null === $intervention) {
            return $this->json(['message' => 'Intervention introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $equipment = $this->equipmentRepository->find($equipmentId);
        if (null === $equipment) {
            return $this->json(['message' => 'Équipement introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $intervention->addEquipment($equipment);
        $this->entityManager->flush();

        return $this->json($this->serialize($intervention));
    }

    #[Route('/{id}/equipment/{equipmentId}', name: 'api_admin_interventions_remove_equipment', methods: ['DELETE'])]
    public function removeEquipment(int $id, int $equipmentId): JsonResponse
    {
        $intervention = $this->interventionRepository->find($id);
        if (null === $intervention) {
            return $this->json(['message' => 'Intervention introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $equipment = $this->equipmentRepository->find($equipmentId);
        if (null === $equipment) {
            return $this->json(['message' => 'Équipement introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $intervention->removeEquipment($equipment);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    /** @return array<string, mixed> */
    private function serialize(Intervention $intervention): array
    {
        return [
            'id' => $intervention->getId(),
            'name' => $intervention->getName(),
            'description' => $intervention->getDescription(),
            'estimatedDuration' => $intervention->getEstimatedDuration(),
            'difficulty' => $intervention->getDifficulty()?->value,
            'equipments' => array_map(fn ($e) => [
                'id' => $e->getId(),
                'name' => $e->getName(),
                'type' => $e->getType()->value,
            ], $intervention->getEquipments()->toArray()),
        ];
    }
}
