<?php

namespace App\Controller\Me;

use App\Entity\User;
use App\Entity\Vehicle;
use App\Repository\VehicleRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

class VehicleController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly VehicleRepository $vehicleRepository,
    ) {
    }

    #[Route('/api/me/vehicles', name: 'api_me_vehicles_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $vehicles = $this->vehicleRepository->findByUser($user->getId());

        return $this->json(array_map($this->serialize(...), $vehicles));
    }

    #[Route('/api/me/vehicles', name: 'api_me_vehicles_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $data = json_decode($request->getContent(), true);

        if (empty($data['brand']) || empty($data['model'])) {
            return $this->json(['message' => 'Les champs brand et model sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        if (!empty($data['licensePlate'])) {
            $plate = $this->normalizePlate($data['licensePlate']);
            if ($this->vehicleRepository->isLicensePlateTaken($plate)) {
                return $this->json(['message' => 'Cette plaque d\'immatriculation est déjà enregistrée.'], Response::HTTP_CONFLICT);
            }
        }

        $vehicle = new Vehicle();
        $vehicle->setUser($user);
        $vehicle->setBrand(trim($data['brand']));
        $vehicle->setModel(trim($data['model']));

        if (!empty($data['year'])) {
            $vehicle->setYear((int) $data['year']);
        }

        if (!empty($data['licensePlate'])) {
            $vehicle->setLicensePlate($this->normalizePlate($data['licensePlate']));
        }

        $isDefault = $data['isDefault'] ?? false;
        if ($isDefault) {
            $this->clearDefaultVehicles($user);
        }
        $vehicle->setIsDefault((bool) $isDefault);

        // Premier véhicule → automatiquement par défaut
        if ($user->getVehicles()->isEmpty()) {
            $vehicle->setIsDefault(true);
        }

        $this->entityManager->persist($vehicle);
        $this->entityManager->flush();

        return $this->json($this->serialize($vehicle), Response::HTTP_CREATED);
    }

    #[Route('/api/me/vehicles/{id}', name: 'api_me_vehicles_update', methods: ['PUT'])]
    public function update(int $id, Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $vehicle = $this->vehicleRepository->find($id);
        if (null === $vehicle || $vehicle->getUser()->getId() !== $user->getId()) {
            return $this->json(['message' => 'Véhicule introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (!empty($data['licensePlate'])) {
            $plate = $this->normalizePlate($data['licensePlate']);
            if ($this->vehicleRepository->isLicensePlateTaken($plate, $vehicle->getId())) {
                return $this->json(['message' => 'Cette plaque d\'immatriculation est déjà enregistrée.'], Response::HTTP_CONFLICT);
            }
            $vehicle->setLicensePlate($plate);
        } elseif (array_key_exists('licensePlate', $data)) {
            $vehicle->setLicensePlate(null);
        }

        if (!empty($data['brand'])) {
            $vehicle->setBrand(trim($data['brand']));
        }
        if (!empty($data['model'])) {
            $vehicle->setModel(trim($data['model']));
        }
        if (array_key_exists('year', $data)) {
            $vehicle->setYear(null !== $data['year'] ? (int) $data['year'] : null);
        }

        if (isset($data['isDefault']) && true === $data['isDefault']) {
            $this->clearDefaultVehicles($user);
            $vehicle->setIsDefault(true);
        }

        $this->entityManager->flush();

        return $this->json($this->serialize($vehicle));
    }

    #[Route('/api/me/vehicles/{id}', name: 'api_me_vehicles_delete', methods: ['DELETE'])]
    public function delete(int $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();

        $vehicle = $this->vehicleRepository->find($id);
        if (null === $vehicle || $vehicle->getUser()->getId() !== $user->getId()) {
            return $this->json(['message' => 'Véhicule introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $wasDefault = $vehicle->isDefault();

        $this->entityManager->remove($vehicle);
        $this->entityManager->flush();

        // Si c'était le véhicule par défaut, on en désigne un autre automatiquement
        if ($wasDefault) {
            $remaining = $this->vehicleRepository->findByUser($user->getId());
            if (!empty($remaining)) {
                $remaining[0]->setIsDefault(true);
                $this->entityManager->flush();
            }
        }

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    private function normalizePlate(string $plate): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $plate));
    }

    private function clearDefaultVehicles(User $user): void
    {
        foreach ($user->getVehicles() as $v) {
            $v->setIsDefault(false);
        }
    }

    /** @return array<string, mixed> */
    private function serialize(Vehicle $vehicle): array
    {
        return [
            'id' => $vehicle->getId(),
            'brand' => $vehicle->getBrand(),
            'model' => $vehicle->getModel(),
            'year' => $vehicle->getYear(),
            'licensePlate' => $vehicle->getLicensePlate(),
            'isDefault' => $vehicle->isDefault(),
            'createdAt' => $vehicle->getCreatedAt()->format(\DateTimeInterface::ATOM),
        ];
    }
}
