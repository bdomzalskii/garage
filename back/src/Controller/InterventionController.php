<?php

namespace App\Controller;

use App\Repository\InterventionRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

class InterventionController extends AbstractController
{
    public function __construct(
        private readonly InterventionRepository $interventionRepository,
    ) {
    }

    #[Route('/api/interventions', name: 'api_interventions_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $interventions = $this->interventionRepository->findAll();

        return $this->json(array_map(fn ($i) => [
            'id' => $i->getId(),
            'name' => $i->getName(),
            'description' => $i->getDescription(),
            'estimatedDuration' => $i->getEstimatedDuration(),
            'difficulty' => $i->getDifficulty()?->value,
        ], $interventions));
    }

    #[Route('/api/interventions/{id}/equipment', name: 'api_interventions_equipment', methods: ['GET'])]
    public function equipment(int $id): JsonResponse
    {
        $intervention = $this->interventionRepository->find($id);
        if (null === $intervention) {
            return $this->json(['message' => 'Intervention introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $equipments = array_map(fn ($e) => [
            'id' => $e->getId(),
            'name' => $e->getName(),
            'description' => $e->getDescription(),
            'type' => $e->getType()->value,
            'photo' => $e->getPhoto(),
        ], $intervention->getEquipments()->toArray());

        return $this->json($equipments);
    }
}
