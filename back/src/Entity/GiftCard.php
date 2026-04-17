<?php

namespace App\Entity;

use App\Enum\GiftCardStatus;
use App\Repository\GiftCardRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: GiftCardRepository::class)]
class GiftCard
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    /** @phpstan-ignore property.unusedType */
    private ?int $id = null;

    #[ORM\Column(length: 16, unique: true, nullable: true)]
    private ?string $code = null;

    #[ORM\Column]
    private int $initialAmountCents;

    #[ORM\Column]
    private int $remainingAmountCents;

    #[ORM\Column(enumType: GiftCardStatus::class)]
    private GiftCardStatus $status = GiftCardStatus::PENDING_PAYMENT;

    #[ORM\Column(length: 180)]
    private string $buyerEmail;

    #[ORM\Column(length: 200)]
    private string $buyerName;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: true)]
    private ?User $buyerUser = null;

    #[ORM\Column]
    private bool $isGift = false;

    #[ORM\Column(length: 200, nullable: true)]
    private ?string $recipientName = null;

    #[ORM\Column(length: 180, nullable: true)]
    private ?string $recipientEmail = null;

    #[ORM\Column(type: 'text', nullable: true)]
    private ?string $giftMessage = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $scheduledSendAt = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $giftEmailSentAt = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $stripePaymentIntentId = null;

    #[ORM\Column]
    private \DateTimeImmutable $purchasedAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $expiresAt = null;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    /** @var Collection<int, GiftCardUsage> */
    #[ORM\OneToMany(targetEntity: GiftCardUsage::class, mappedBy: 'giftCard')]
    private Collection $usages;

    public function __construct()
    {
        $this->purchasedAt = new \DateTimeImmutable();
        $this->createdAt = new \DateTimeImmutable();
        $this->usages = new ArrayCollection();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getCode(): ?string
    {
        return $this->code;
    }

    public function setCode(?string $code): static
    {
        $this->code = $code;

        return $this;
    }

    public function getInitialAmountCents(): int
    {
        return $this->initialAmountCents;
    }

    public function setInitialAmountCents(int $initialAmountCents): static
    {
        $this->initialAmountCents = $initialAmountCents;

        return $this;
    }

    public function getRemainingAmountCents(): int
    {
        return $this->remainingAmountCents;
    }

    public function setRemainingAmountCents(int $remainingAmountCents): static
    {
        $this->remainingAmountCents = $remainingAmountCents;

        return $this;
    }

    public function getStatus(): GiftCardStatus
    {
        return $this->status;
    }

    public function setStatus(GiftCardStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function getBuyerEmail(): string
    {
        return $this->buyerEmail;
    }

    public function setBuyerEmail(string $buyerEmail): static
    {
        $this->buyerEmail = $buyerEmail;

        return $this;
    }

    public function getBuyerName(): string
    {
        return $this->buyerName;
    }

    public function setBuyerName(string $buyerName): static
    {
        $this->buyerName = $buyerName;

        return $this;
    }

    public function getBuyerUser(): ?User
    {
        return $this->buyerUser;
    }

    public function setBuyerUser(?User $buyerUser): static
    {
        $this->buyerUser = $buyerUser;

        return $this;
    }

    public function isGift(): bool
    {
        return $this->isGift;
    }

    public function setIsGift(bool $isGift): static
    {
        $this->isGift = $isGift;

        return $this;
    }

    public function getRecipientName(): ?string
    {
        return $this->recipientName;
    }

    public function setRecipientName(?string $recipientName): static
    {
        $this->recipientName = $recipientName;

        return $this;
    }

    public function getRecipientEmail(): ?string
    {
        return $this->recipientEmail;
    }

    public function setRecipientEmail(?string $recipientEmail): static
    {
        $this->recipientEmail = $recipientEmail;

        return $this;
    }

    public function getGiftMessage(): ?string
    {
        return $this->giftMessage;
    }

    public function setGiftMessage(?string $giftMessage): static
    {
        $this->giftMessage = $giftMessage;

        return $this;
    }

    public function getScheduledSendAt(): ?\DateTimeImmutable
    {
        return $this->scheduledSendAt;
    }

    public function setScheduledSendAt(?\DateTimeImmutable $scheduledSendAt): static
    {
        $this->scheduledSendAt = $scheduledSendAt;

        return $this;
    }

    public function getGiftEmailSentAt(): ?\DateTimeImmutable
    {
        return $this->giftEmailSentAt;
    }

    public function setGiftEmailSentAt(?\DateTimeImmutable $giftEmailSentAt): static
    {
        $this->giftEmailSentAt = $giftEmailSentAt;

        return $this;
    }

    public function getStripePaymentIntentId(): ?string
    {
        return $this->stripePaymentIntentId;
    }

    public function setStripePaymentIntentId(?string $stripePaymentIntentId): static
    {
        $this->stripePaymentIntentId = $stripePaymentIntentId;

        return $this;
    }

    public function getPurchasedAt(): \DateTimeImmutable
    {
        return $this->purchasedAt;
    }

    public function setPurchasedAt(\DateTimeImmutable $purchasedAt): static
    {
        $this->purchasedAt = $purchasedAt;

        return $this;
    }

    public function getExpiresAt(): ?\DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function setExpiresAt(?\DateTimeImmutable $expiresAt): static
    {
        $this->expiresAt = $expiresAt;

        return $this;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    /** @return Collection<int, GiftCardUsage> */
    public function getUsages(): Collection
    {
        return $this->usages;
    }

    public function isExpired(): bool
    {
        return null !== $this->expiresAt && $this->expiresAt < new \DateTimeImmutable();
    }

    public function isUsable(): bool
    {
        return GiftCardStatus::ACTIVE === $this->status
            && !$this->isExpired()
            && $this->remainingAmountCents > 0;
    }
}
