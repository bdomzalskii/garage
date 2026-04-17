<?php

namespace App\Controller;

use App\Repository\FaqRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

class FaqController extends AbstractController
{
    public function __construct(
        private readonly FaqRepository $faqRepository,
    ) {
    }

    #[Route('/api/faq', name: 'api_faq_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json(array_map(
            fn ($f) => $this->serialize($f),
            $this->faqRepository->findBy([], ['position' => 'ASC'])
        ));
    }

    /** @return array<string, mixed> */
    private function serialize(\App\Entity\Faq $faq): array
    {
        return [
            'id' => $faq->getId(),
            'question' => $faq->getQuestion(),
            'answer' => $faq->getAnswer(),
            'position' => $faq->getPosition(),
        ];
    }
}
