<?php

namespace App\Controller;

use App\Entity\GalleryPhoto;
use App\Repository\GalleryCategoryRepository;
use App\Repository\GalleryPhotoRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

class GalleryController extends AbstractController
{
    public function __construct(
        private readonly GalleryPhotoRepository $photoRepository,
        private readonly GalleryCategoryRepository $categoryRepository,
    ) {
    }

    #[Route('/api/gallery/categories', name: 'api_gallery_categories', methods: ['GET'])]
    public function categories(): JsonResponse
    {
        return $this->json(array_map(
            fn ($c) => ['id' => $c->getId(), 'name' => $c->getName(), 'slug' => $c->getSlug(), 'position' => $c->getPosition()],
            $this->categoryRepository->findBy([], ['position' => 'ASC'])
        ));
    }

    #[Route('/api/gallery', name: 'api_gallery_photos', methods: ['GET'])]
    public function photos(Request $request): JsonResponse
    {
        $categorySlug = $request->query->get('category');

        if (null !== $categorySlug) {
            $photos = $this->photoRepository->findByCategory($categorySlug);
        } else {
            $photos = $this->photoRepository->findBy([], ['position' => 'ASC']);
        }

        return $this->json(array_map(fn ($p) => $this->serializePhoto($p), $photos));
    }

    /** @return array<string, mixed> */
    private function serializePhoto(GalleryPhoto $photo): array
    {
        return [
            'id' => $photo->getId(),
            'filename' => $photo->getFilename(),
            'alt' => $photo->getAlt(),
            'position' => $photo->getPosition(),
            'categories' => array_map(
                fn ($c) => ['id' => $c->getId(), 'name' => $c->getName(), 'slug' => $c->getSlug()],
                $photo->getCategories()->toArray()
            ),
        ];
    }
}
