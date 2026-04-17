<?php

namespace App\Controller;

use App\Repository\BridgeRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

class BridgeController extends AbstractController
{
    public function __construct(
        private readonly BridgeRepository $bridgeRepository,
    ) {
    }

    #[Route('/api/bridges', name: 'api_bridges_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $bridges = $this->bridgeRepository->findBy(['isMaintenance' => false]);

        return $this->json(array_map(fn ($b) => [
            'id' => $b->getId(),
            'name' => $b->getName(),
            'type' => $b->getType()->value,
            'description' => $b->getDescription(),
            'photo' => $b->getPhoto(),
        ], $bridges));
    }

    #[Route('/api/bridges/{id}', name: 'api_bridges_get', methods: ['GET'])]
    public function get(int $id): JsonResponse
    {
        $bridge = $this->bridgeRepository->find($id);
        if (null === $bridge) {
            return $this->json(['message' => 'Pont introuvable.'], Response::HTTP_NOT_FOUND);
        }

        return $this->json([
            'id' => $bridge->getId(),
            'name' => $bridge->getName(),
            'type' => $bridge->getType()->value,
            'description' => $bridge->getDescription(),
            'photo' => $bridge->getPhoto(),
        ]);
    }
}
