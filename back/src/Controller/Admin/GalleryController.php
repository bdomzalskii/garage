<?php

namespace App\Controller\Admin;

use App\Entity\GalleryCategory;
use App\Entity\GalleryPhoto;
use App\Repository\GalleryCategoryRepository;
use App\Repository\GalleryPhotoRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\String\Slugger\SluggerInterface;

#[Route('/api/admin/gallery')]
class GalleryController extends AbstractController
{
    public function __construct(
        private readonly GalleryPhotoRepository $photoRepository,
        private readonly GalleryCategoryRepository $categoryRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly SluggerInterface $slugger,
    ) {
    }

    // --- Categories ---

    #[Route('/categories', name: 'api_admin_gallery_categories_list', methods: ['GET'])]
    public function listCategories(): JsonResponse
    {
        return $this->json(array_map(
            fn ($c) => $this->serializeCategory($c),
            $this->categoryRepository->findBy([], ['position' => 'ASC'])
        ));
    }

    #[Route('/categories', name: 'api_admin_gallery_categories_create', methods: ['POST'])]
    public function createCategory(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        if (empty($data['name'])) {
            return $this->json(['message' => 'Le champ name est obligatoire.'], Response::HTTP_BAD_REQUEST);
        }

        $slug = strtolower((string) $this->slugger->slug($data['name']));

        if (null !== $this->categoryRepository->findOneBy(['slug' => $slug])) {
            return $this->json(['message' => 'Une catégorie avec ce nom existe déjà.'], Response::HTTP_CONFLICT);
        }

        $category = new GalleryCategory();
        $category->setName($data['name']);
        $category->setSlug($slug);
        $category->setPosition((int) ($data['position'] ?? $this->nextCategoryPosition()));

        $this->entityManager->persist($category);
        $this->entityManager->flush();

        return $this->json($this->serializeCategory($category), Response::HTTP_CREATED);
    }

    #[Route('/categories/{id}', name: 'api_admin_gallery_categories_update', methods: ['PUT'])]
    public function updateCategory(int $id, Request $request): JsonResponse
    {
        $category = $this->categoryRepository->find($id);
        if (null === $category) {
            return $this->json(['message' => 'Catégorie introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['name'])) {
            $slug = strtolower((string) $this->slugger->slug($data['name']));
            $existing = $this->categoryRepository->findOneBy(['slug' => $slug]);
            if (null !== $existing && $existing->getId() !== $category->getId()) {
                return $this->json(['message' => 'Une catégorie avec ce nom existe déjà.'], Response::HTTP_CONFLICT);
            }
            $category->setName($data['name']);
            $category->setSlug($slug);
        }
        if (isset($data['position'])) {
            $category->setPosition((int) $data['position']);
        }

        $this->entityManager->flush();

        return $this->json($this->serializeCategory($category));
    }

    #[Route('/categories/{id}', name: 'api_admin_gallery_categories_delete', methods: ['DELETE'])]
    public function deleteCategory(int $id): JsonResponse
    {
        $category = $this->categoryRepository->find($id);
        if (null === $category) {
            return $this->json(['message' => 'Catégorie introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($category);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    // --- Photos ---

    #[Route('/photos', name: 'api_admin_gallery_photos_list', methods: ['GET'])]
    public function listPhotos(): JsonResponse
    {
        return $this->json(array_map(
            fn ($p) => $this->serializePhoto($p),
            $this->photoRepository->findBy([], ['position' => 'ASC'])
        ));
    }

    #[Route('/photos', name: 'api_admin_gallery_photos_create', methods: ['POST'])]
    public function createPhoto(Request $request): JsonResponse
    {
        $file = $request->files->get('file');
        if (null === $file) {
            return $this->json(['message' => 'Le fichier est obligatoire.'], Response::HTTP_BAD_REQUEST);
        }

        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!in_array($file->getMimeType(), $allowedMimes, true)) {
            return $this->json(['message' => 'Format non supporté. Utilisez JPEG, PNG, WebP ou GIF.'], Response::HTTP_BAD_REQUEST);
        }

        $filename = uniqid('gallery_', true).'.'.$file->guessExtension();
        $uploadDir = $this->getParameter('kernel.project_dir').'/public/uploads/gallery';
        $file->move($uploadDir, $filename);

        $photo = new GalleryPhoto();
        $photo->setFilename($filename);
        $photo->setAlt($request->request->get('alt'));
        $photo->setPosition((int) ($request->request->get('position') ?? $this->nextPhotoPosition()));

        $categoryIds = json_decode((string) ($request->request->get('categoryIds') ?? '[]'), true);
        foreach ($categoryIds as $categoryId) {
            $category = $this->categoryRepository->find((int) $categoryId);
            if (null !== $category) {
                $photo->addCategory($category);
            }
        }

        $this->entityManager->persist($photo);
        $this->entityManager->flush();

        return $this->json($this->serializePhoto($photo), Response::HTTP_CREATED);
    }

    #[Route('/photos/{id}', name: 'api_admin_gallery_photos_update', methods: ['PUT'])]
    public function updatePhoto(int $id, Request $request): JsonResponse
    {
        $photo = $this->photoRepository->find($id);
        if (null === $photo) {
            return $this->json(['message' => 'Photo introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (array_key_exists('alt', $data)) {
            $photo->setAlt($data['alt']);
        }
        if (isset($data['position'])) {
            $photo->setPosition((int) $data['position']);
        }

        $this->entityManager->flush();

        return $this->json($this->serializePhoto($photo));
    }

    #[Route('/photos/{id}', name: 'api_admin_gallery_photos_delete', methods: ['DELETE'])]
    public function deletePhoto(int $id): JsonResponse
    {
        $photo = $this->photoRepository->find($id);
        if (null === $photo) {
            return $this->json(['message' => 'Photo introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $filepath = $this->getParameter('kernel.project_dir').'/public/uploads/gallery/'.$photo->getFilename();
        if (file_exists($filepath)) {
            unlink($filepath);
        }

        $this->entityManager->remove($photo);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/photos/{id}/categories/{categoryId}', name: 'api_admin_gallery_photos_add_category', methods: ['POST'])]
    public function addCategory(int $id, int $categoryId): JsonResponse
    {
        $photo = $this->photoRepository->find($id);
        if (null === $photo) {
            return $this->json(['message' => 'Photo introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $category = $this->categoryRepository->find($categoryId);
        if (null === $category) {
            return $this->json(['message' => 'Catégorie introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $photo->addCategory($category);
        $this->entityManager->flush();

        return $this->json($this->serializePhoto($photo));
    }

    #[Route('/photos/{id}/categories/{categoryId}', name: 'api_admin_gallery_photos_remove_category', methods: ['DELETE'])]
    public function removeCategory(int $id, int $categoryId): JsonResponse
    {
        $photo = $this->photoRepository->find($id);
        if (null === $photo) {
            return $this->json(['message' => 'Photo introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $category = $this->categoryRepository->find($categoryId);
        if (null === $category) {
            return $this->json(['message' => 'Catégorie introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $photo->removeCategory($category);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    private function nextCategoryPosition(): int
    {
        $last = $this->categoryRepository->findBy([], ['position' => 'DESC'], 1);

        return empty($last) ? 0 : $last[0]->getPosition() + 1;
    }

    private function nextPhotoPosition(): int
    {
        $last = $this->photoRepository->findBy([], ['position' => 'DESC'], 1);

        return empty($last) ? 0 : $last[0]->getPosition() + 1;
    }

    /** @return array<string, mixed> */
    private function serializeCategory(GalleryCategory $category): array
    {
        return [
            'id' => $category->getId(),
            'name' => $category->getName(),
            'slug' => $category->getSlug(),
            'position' => $category->getPosition(),
        ];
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
