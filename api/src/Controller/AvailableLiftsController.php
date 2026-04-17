<?php

namespace App\Controller;

use App\Repository\LiftRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Serializer\SerializerInterface;

#[AsController]
class AvailableLiftsController extends AbstractController
{
    public function __invoke(Request $request, LiftRepository $liftRepository, SerializerInterface $serializer): JsonResponse
    {
        $startAtStr = $request->query->get('startAt');
        $endAtStr = $request->query->get('endAt');

        if (!$startAtStr || !$endAtStr) {
            $data = $liftRepository->findAll();
        } else {
            try {
                $startAt = new \DateTimeImmutable($startAtStr);
                $endAt = new \DateTimeImmutable($endAtStr);
                $data = $liftRepository->findAvailableLifts($startAt, $endAt);
            } catch (\Exception $e) {
                 return new JsonResponse(['error' => 'Format de date invalide'], 400);
            }
        }

        // Manually serialize to JSON-LD to match API Platform expectation or just JSON
        // Using 'jsonld' format if possible to keep Hydra context but 'json' is safer for raw controller
        $json = $serializer->serialize($data, 'json', ['groups' => ['lift:read']]);
        
        return new JsonResponse($json, 200, [], true);
    }
}
