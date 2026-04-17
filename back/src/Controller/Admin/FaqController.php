<?php

namespace App\Controller\Admin;

use App\Entity\Faq;
use App\Repository\FaqRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/admin/faq')]
class FaqController extends AbstractController
{
    public function __construct(
        private readonly FaqRepository $faqRepository,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('', name: 'api_admin_faq_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json(array_map(
            fn ($f) => $this->serialize($f),
            $this->faqRepository->findBy([], ['position' => 'ASC'])
        ));
    }

    #[Route('', name: 'api_admin_faq_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);

        if (empty($data['question']) || empty($data['answer'])) {
            return $this->json(['message' => 'Les champs question et answer sont obligatoires.'], Response::HTTP_BAD_REQUEST);
        }

        $faq = new Faq();
        $faq->setQuestion($data['question']);
        $faq->setAnswer($data['answer']);
        $faq->setPosition((int) ($data['position'] ?? $this->nextPosition()));

        $this->entityManager->persist($faq);
        $this->entityManager->flush();

        return $this->json($this->serialize($faq), Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_admin_faq_update', methods: ['PUT'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $faq = $this->faqRepository->find($id);
        if (null === $faq) {
            return $this->json(['message' => 'FAQ introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['question'])) {
            $faq->setQuestion($data['question']);
        }
        if (isset($data['answer'])) {
            $faq->setAnswer($data['answer']);
        }
        if (isset($data['position'])) {
            $faq->setPosition((int) $data['position']);
        }

        $this->entityManager->flush();

        return $this->json($this->serialize($faq));
    }

    #[Route('/{id}', name: 'api_admin_faq_delete', methods: ['DELETE'])]
    public function delete(int $id): JsonResponse
    {
        $faq = $this->faqRepository->find($id);
        if (null === $faq) {
            return $this->json(['message' => 'FAQ introuvable.'], Response::HTTP_NOT_FOUND);
        }

        $this->entityManager->remove($faq);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    private function nextPosition(): int
    {
        $last = $this->faqRepository->findBy([], ['position' => 'DESC'], 1);

        return empty($last) ? 0 : $last[0]->getPosition() + 1;
    }

    /** @return array<string, mixed> */
    private function serialize(Faq $faq): array
    {
        return [
            'id' => $faq->getId(),
            'question' => $faq->getQuestion(),
            'answer' => $faq->getAnswer(),
            'position' => $faq->getPosition(),
        ];
    }
}
