<?php

namespace App\DataFixtures;

use App\Entity\Bridge;
use App\Entity\Equipment;
use App\Entity\ExceptionalClosure;
use App\Entity\ExceptionalOpening;
use App\Entity\Faq;
use App\Entity\GarageSchedule;
use App\Entity\GiftCard;
use App\Entity\GiftCardUsage;
use App\Entity\Intervention;
use App\Entity\Reservation;
use App\Entity\Subscription;
use App\Entity\User;
use App\Enum\BridgeType;
use App\Enum\EquipmentType;
use App\Enum\GiftCardStatus;
use App\Enum\InterventionDifficulty;
use App\Enum\ReservationStatus;
use App\Enum\SubscriptionCreatedBy;
use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Persistence\ObjectManager;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class AppFixtures extends Fixture
{
    public function __construct(
        private readonly UserPasswordHasherInterface $passwordHasher,
    ) {
    }

    public function load(ObjectManager $manager): void
    {
        $now = new \DateTimeImmutable();

        $bridges = $this->loadBridges($manager);
        $this->loadSchedule($manager);
        $this->loadExceptionalDates($manager, $now);
        $equipments = $this->loadEquipments($manager);
        $interventions = $this->loadInterventions($manager, $equipments);
        $users = $this->loadUsers($manager, $now);
        $reservations = $this->loadReservations($manager, $users, $bridges, $interventions, $now);
        $this->loadGiftCards($manager, $users, $reservations, $now);
        $this->loadFaq($manager);

        $manager->flush();
    }

    /** @return Bridge[] */
    private function loadBridges(ObjectManager $manager): array
    {
        $bridgesData = [
            ['Pont Alpha',   BridgeType::TWO_COLUMNS,  'Pont 2 colonnes — zone A'],
            ['Pont Beta',    BridgeType::TWO_COLUMNS,  'Pont 2 colonnes — zone B'],
            ['Pont Gamma',   BridgeType::TWO_COLUMNS,  'Pont 2 colonnes — zone C'],
            ['Pont Delta',   BridgeType::TWO_COLUMNS,  'Pont 2 colonnes — zone D'],
            ['Pont Epsilon', BridgeType::TWO_COLUMNS,  'Pont 2 colonnes — zone E'],
            ['Pont Omega',   BridgeType::FOUR_COLUMNS, 'Pont 4 colonnes — grande capacité, idéal SUV et utilitaires'],
        ];

        $bridges = [];
        foreach ($bridgesData as [$name, $type, $description]) {
            $bridge = new Bridge();
            $bridge->setName($name);
            $bridge->setType($type);
            $bridge->setDescription($description);
            $bridge->setIsMaintenance(false);
            $manager->persist($bridge);
            $bridges[] = $bridge;
        }

        // Gamma en maintenance
        $bridges[2]->setIsMaintenance(true);

        return $bridges;
    }

    private function loadSchedule(ObjectManager $manager): void
    {
        // 0=Lundi … 6=Dimanche — breakStart/breakEnd : pause déjeuner
        $schedule = [
            0 => ['isOpen' => true,  'open' => '09:00', 'close' => '18:00', 'breakStart' => '12:00', 'breakEnd' => '13:30'],
            1 => ['isOpen' => true,  'open' => '09:00', 'close' => '18:00', 'breakStart' => '12:00', 'breakEnd' => '13:30'],
            2 => ['isOpen' => true,  'open' => '09:00', 'close' => '18:30', 'breakStart' => '12:00', 'breakEnd' => '13:30'],
            3 => ['isOpen' => true,  'open' => '09:00', 'close' => '18:00', 'breakStart' => '12:00', 'breakEnd' => '13:30'],
            4 => ['isOpen' => true,  'open' => '09:00', 'close' => '17:30', 'breakStart' => '12:00', 'breakEnd' => '13:30'],
            5 => ['isOpen' => true,  'open' => '09:00', 'close' => '17:00', 'breakStart' => '12:00', 'breakEnd' => '13:00'],
            6 => ['isOpen' => false, 'open' => null,    'close' => null,    'breakStart' => null,    'breakEnd' => null],
        ];

        foreach ($schedule as $dayOfWeek => $data) {
            $s = new GarageSchedule();
            $s->setDayOfWeek($dayOfWeek);
            $s->setIsOpen($data['isOpen']);
            if (null !== $data['open']) {
                $s->setOpenTime(new \DateTime($data['open']));
                $s->setCloseTime(new \DateTime($data['close']));
            }
            if (null !== $data['breakStart']) {
                $s->setBreakStartTime(new \DateTime($data['breakStart']));
                $s->setBreakEndTime(new \DateTime($data['breakEnd']));
            }
            $manager->persist($s);
        }
    }

    private function loadExceptionalDates(ObjectManager $manager, \DateTimeImmutable $now): void
    {
        // Fermeture journée complète dans 5 jours (jour férié)
        $c1 = new ExceptionalClosure();
        $c1->setIsFullDay(true);
        $c1->setStartDatetime($now->modify('+5 days')->setTime(0, 0, 0));
        $c1->setEndDatetime($now->modify('+5 days')->setTime(23, 59, 59));
        $c1->setReason('Jour férié');
        $manager->persist($c1);

        // Fermeture journée complète sur 3 jours dans ~2 semaines (congés)
        $c2 = new ExceptionalClosure();
        $c2->setIsFullDay(true);
        $c2->setStartDatetime($now->modify('+12 days')->setTime(0, 0, 0));
        $c2->setEndDatetime($now->modify('+14 days')->setTime(23, 59, 59));
        $c2->setReason('Congés annuels');
        $manager->persist($c2);

        // Fermeture partielle dans 8 jours (entretien le matin)
        $c3 = new ExceptionalClosure();
        $c3->setIsFullDay(false);
        $c3->setStartDatetime($now->modify('+8 days')->setTime(9, 0, 0));
        $c3->setEndDatetime($now->modify('+8 days')->setTime(12, 0, 0));
        $c3->setReason('Entretien des installations');
        $manager->persist($c3);

        // Ouvertures exceptionnelles : 1er et 3ème dimanche du mois courant
        foreach ([1, 3] as $n) {
            $sunday = $this->getNthSundayOfMonth($now, $n);
            if ($sunday > $now) {
                $o = new ExceptionalOpening();
                $o->setStartDatetime($sunday->setTime(9, 0, 0));
                $o->setEndDatetime($sunday->setTime(13, 0, 0));
                $o->setReason('Ouverture dominicale');
                // 3ème dimanche : pause de 30 min au milieu
                if (3 === $n) {
                    $o->setBreakStartTime(new \DateTime('11:30'));
                    $o->setBreakEndTime(new \DateTime('12:00'));
                }
                $manager->persist($o);
            }
        }
    }

    private function getNthSundayOfMonth(\DateTimeImmutable $date, int $n): \DateTimeImmutable
    {
        $firstDay = $date->modify('first day of this month');
        $dayOfWeek = (int) $firstDay->format('N');
        $daysUntilSunday = (7 - $dayOfWeek) % 7;
        $firstSunday = $firstDay->modify("+{$daysUntilSunday} days");

        return $firstSunday->modify('+'.(($n - 1) * 7).' days');
    }

    /** @return array<string, Equipment> */
    private function loadEquipments(ObjectManager $manager): array
    {
        $data = [
            ['Clé à chocs pneumatique',   EquipmentType::MACHINE, 4, "Couple jusqu'à 1200 Nm"],
            ['Cric hydraulique 3T',        EquipmentType::MACHINE, 3, 'Capacité 3 tonnes'],
            ['Chandelles de sécurité',     EquipmentType::TOOL,    8, 'Par lot de 2'],
            ['Jeu de clés dynamométriques', EquipmentType::TOOL,    3, '20-200 Nm'],
            ['Perceuse-visseuse',          EquipmentType::MACHINE, 2, 'Sans fil, 18V'],
            ["Meuleuse d'angle",           EquipmentType::MACHINE, 2, '125mm'],
            ['Multimètre numérique',       EquipmentType::TOOL,    3, 'Mesure tension/courant/résistance'],
            ['Valise de diagnostic OBD2',  EquipmentType::MACHINE, 2, 'Compatible toutes marques'],
            ["Compresseur d'air",          EquipmentType::MACHINE, 2, '50L — 8 bars'],
            ['Extracteur de roulements',   EquipmentType::TOOL,    2, 'Kit complet'],
            ['Jeu de tournevis',           EquipmentType::TOOL,    5, 'Plat, cruciforme, Torx'],
            ['Nettoyeur haute pression',   EquipmentType::MACHINE, 1, '150 bars'],
        ];

        $equipments = [];
        foreach ($data as [$name, $type, $quantity, $description]) {
            $e = new Equipment();
            $e->setName($name);
            $e->setType($type);
            $e->setQuantity($quantity);
            $e->setDescription($description);
            $manager->persist($e);
            $equipments[$name] = $e;
        }

        return $equipments;
    }

    /**
     * @param array<string, Equipment> $equipments
     *
     * @return Intervention[]
     */
    private function loadInterventions(ObjectManager $manager, array $equipments): array
    {
        $data = [
            [
                'name' => 'Vidange',
                'desc' => 'Vidange moteur et remplacement du filtre à huile',
                'duration' => 45,
                'difficulty' => InterventionDifficulty::EASY,
                'equipment' => ['Clé à chocs pneumatique', 'Cric hydraulique 3T', 'Chandelles de sécurité'],
            ],
            [
                'name' => 'Changement de pneus',
                'desc' => 'Démontage/montage et équilibrage des pneumatiques',
                'duration' => 60,
                'difficulty' => InterventionDifficulty::EASY,
                'equipment' => ['Clé à chocs pneumatique', 'Cric hydraulique 3T', 'Chandelles de sécurité'],
            ],
            [
                'name' => 'Révision freins',
                'desc' => 'Remplacement plaquettes, disques et vérification du circuit de freinage',
                'duration' => 90,
                'difficulty' => InterventionDifficulty::MEDIUM,
                'equipment' => ['Clé à chocs pneumatique', 'Cric hydraulique 3T', 'Chandelles de sécurité', 'Jeu de clés dynamométriques'],
            ],
            [
                'name' => 'Remplacement distribution',
                'desc' => 'Kit distribution complet (courroie, tendeur, galet)',
                'duration' => 240,
                'difficulty' => InterventionDifficulty::HARD,
                'equipment' => ['Jeu de clés dynamométriques', 'Perceuse-visseuse', 'Extracteur de roulements', 'Jeu de tournevis'],
            ],
            [
                'name' => 'Diagnostic électronique',
                'desc' => 'Lecture et effacement des codes défauts, analyse des paramètres',
                'duration' => 60,
                'difficulty' => InterventionDifficulty::MEDIUM,
                'equipment' => ['Valise de diagnostic OBD2', 'Multimètre numérique'],
            ],
            [
                'name' => 'Remplacement amortisseurs',
                'desc' => 'Dépose/pose des amortisseurs avant ou arrière',
                'duration' => 120,
                'difficulty' => InterventionDifficulty::MEDIUM,
                'equipment' => ['Clé à chocs pneumatique', 'Cric hydraulique 3T', 'Chandelles de sécurité', 'Jeu de clés dynamométriques'],
            ],
            [
                'name' => 'Travaux de carrosserie',
                'desc' => 'Retouches, ponçage et préparation peinture',
                'duration' => 180,
                'difficulty' => InterventionDifficulty::HARD,
                'equipment' => ["Meuleuse d'angle", "Compresseur d'air", 'Nettoyeur haute pression', 'Jeu de tournevis'],
            ],
        ];

        $interventions = [];
        foreach ($data as $item) {
            $intervention = new Intervention();
            $intervention->setName($item['name']);
            $intervention->setDescription($item['desc']);
            $intervention->setEstimatedDuration($item['duration']);
            $intervention->setDifficulty($item['difficulty']);
            foreach ($item['equipment'] as $name) {
                if (isset($equipments[$name])) {
                    $intervention->addEquipment($equipments[$name]);
                }
            }
            $manager->persist($intervention);
            $interventions[] = $intervention;
        }

        return $interventions;
    }

    /** @return User[] */
    private function loadUsers(ObjectManager $manager, \DateTimeImmutable $now): array
    {
        $usersData = [
            ['jean.dupont@email.com',    'Jean',    'Dupont',  '0612345678', true],
            ['marie.martin@email.com',   'Marie',   'Martin',  '0623456789', true],
            ['pierre.bernard@email.com', 'Pierre',  'Bernard', '0634567890', false],
            ['sophie.thomas@email.com',  'Sophie',  'Thomas',  '0645678901', true],
            ['lucas.petit@email.com',    'Lucas',   'Petit',   '0656789012', false],
            ['emma.robert@email.com',    'Emma',    'Robert',  '0667890123', false],
            ['hugo.richard@email.com',   'Hugo',    'Richard', '0678901234', true],
            ['camille.durand@email.com', 'Camille', 'Durand',  '0689012345', false],
            ['alexis.moreau@email.com',  'Alexis',  'Moreau',  '0690123456', false],
            ['chloe.simon@email.com',    'Chloé',   'Simon',   '0601234567', true],
        ];

        $users = [];
        foreach ($usersData as [$email, $firstName, $lastName, $phone, $isSubscribed]) {
            $user = new User();
            $user->setEmail($email);
            $user->setFirstName($firstName);
            $user->setLastName($lastName);
            $user->setPhone($phone);
            $user->setPassword($this->passwordHasher->hashPassword($user, 'test123'));
            $manager->persist($user);

            if ($isSubscribed) {
                $sub = new Subscription();
                $sub->setUser($user);
                $sub->setStartedAt($now->modify('-3 months'));
                $sub->setExpiresAt($now->modify('+9 months'));
                $sub->setPricePaid(5000);
                $sub->setCreatedBy(SubscriptionCreatedBy::SELF);
                $manager->persist($sub);
            }

            $users[] = $user;
        }

        return $users;
    }

    /**
     * @param User[]         $users
     * @param Bridge[]       $bridges
     * @param Intervention[] $interventions
     *
     * @return Reservation[]
     */
    private function loadReservations(
        ObjectManager $manager,
        array $users,
        array $bridges,
        array $interventions,
        \DateTimeImmutable $now,
    ): array {
        $reservations = [];
        $availableBridges = array_values(array_filter($bridges, fn ($b) => !$b->isMaintenance()));
        $durations = [30, 45, 60, 90, 120, 180];
        $startHours = [9, 10, 11, 14, 15, 16];

        // Closed offsets: +5 (férié), +12/+13/+14 (congés)
        $closedOffsets = [5, 12, 13, 14];

        for ($dayOffset = 0; $dayOffset <= 15; ++$dayOffset) {
            $date = $now->modify("+{$dayOffset} days");
            $dayOfWeek = (int) $date->format('N') - 1; // 0=Mon, 6=Sun

            if (6 === $dayOfWeek || in_array($dayOffset, $closedOffsets)) {
                continue;
            }

            $closeHour = 5 === $dayOfWeek ? 17 : 18;
            $reservationsForDay = random_int(2, 4);
            $usedPairs = [];

            for ($r = 0; $r < $reservationsForDay; ++$r) {
                $bridge = $availableBridges[array_rand($availableBridges)];
                $user = $users[array_rand($users)];

                $pairKey = $user->getEmail().'_'.$bridge->getName().'_'.$date->format('Y-m-d');
                if (in_array($pairKey, $usedPairs)) {
                    continue;
                }
                $usedPairs[] = $pairKey;

                $duration = $durations[array_rand($durations)];
                $startHour = $startHours[array_rand($startHours)];
                $maxStart = $closeHour - (int) ceil($duration / 60) - 1;
                if ($startHour > $maxStart) {
                    $startHour = max(9, $maxStart);
                }

                $startMin = [0, 15, 30, 45][array_rand([0, 15, 30, 45])];
                $start = $date->setTime($startHour, $startMin, 0);
                $end = $start->modify("+{$duration} minutes");

                if ((int) $end->format('H') > $closeHour) {
                    continue;
                }

                $hourlyRate = $user->isSubscribed() ? 20 : 25;
                $totalPrice = (int) round(($duration / 60) * $hourlyRate * 100);

                $reservation = new Reservation();
                $reservation->setUser($user);
                $reservation->setBridge($bridge);
                $reservation->setStartDatetime($start);
                $reservation->setEndDatetime($end);
                $reservation->setHourlyRate($hourlyRate);
                $reservation->setTotalPrice($totalPrice);
                $reservation->setStripePaymentIntentId('pi_fixture_'.uniqid());
                $reservation->setStatus($start < $now ? ReservationStatus::COMPLETED : ReservationStatus::CONFIRMED);

                $nbInterventions = random_int(0, 2);
                $shuffled = $interventions;
                shuffle($shuffled);
                for ($i = 0; $i < $nbInterventions; ++$i) {
                    $reservation->addIntervention($shuffled[$i]);
                }

                $manager->persist($reservation);
                $reservations[] = $reservation;
            }
        }

        return $reservations;
    }

    /**
     * @param User[]        $users
     * @param Reservation[] $reservations
     */
    private function loadGiftCards(
        ObjectManager $manager,
        array $users,
        array $reservations,
        \DateTimeImmutable $now,
    ): void {
        // 1. Active, full balance, bought by user[0]
        $gc1 = $this->createGiftCard(
            5000,
            5000,
            GiftCardStatus::ACTIVE,
            'MONKEY-ABCD-EF23',
            'jean.dupont@email.com',
            'Jean Dupont',
            $now->modify('-2 months'),
            $users[0],
        );
        $manager->persist($gc1);

        // 2. Active, partially used (100€ initial, 35€ remaining), bought by user[1]
        $gc2 = $this->createGiftCard(
            10000,
            3500,
            GiftCardStatus::ACTIVE,
            'MONKEY-GHJK-MN45',
            'marie.martin@email.com',
            'Marie Martin',
            $now->modify('-4 months'),
            $users[1],
        );
        $manager->persist($gc2);

        // Usage for gc2 linked to first confirmed reservation
        $confirmedReservation = null;
        foreach ($reservations as $r) {
            if (ReservationStatus::CONFIRMED === $r->getStatus()) {
                $confirmedReservation = $r;
                break;
            }
        }
        if ($confirmedReservation) {
            $usage = new GiftCardUsage();
            $usage->setGiftCard($gc2);
            $usage->setReservation($confirmedReservation);
            $usage->setAmountCents(6500);
            $usage->setType('usage');
            $manager->persist($usage);
        }

        // 3. Used (25€, balance 0)
        $gc3 = $this->createGiftCard(
            2500,
            0,
            GiftCardStatus::USED,
            'MONKEY-PQRS-TU67',
            'pierre.bernard@email.com',
            'Pierre Bernard',
            $now->modify('-6 months'),
            $users[2],
        );
        $manager->persist($gc3);

        $completedReservation = null;
        foreach ($reservations as $r) {
            if (ReservationStatus::COMPLETED === $r->getStatus()) {
                $completedReservation = $r;
                break;
            }
        }
        if ($completedReservation) {
            $usage = new GiftCardUsage();
            $usage->setGiftCard($gc3);
            $usage->setReservation($completedReservation);
            $usage->setAmountCents(2500);
            $usage->setType('usage');
            $manager->persist($usage);
        }

        // 4. Expired
        $gc4 = $this->createGiftCard(
            5000,
            5000,
            GiftCardStatus::EXPIRED,
            'MONKEY-VWXY-Z234',
            'sophie.thomas@email.com',
            'Sophie Thomas',
            $now->modify('-14 months'),
            $users[3],
        );
        $gc4->setExpiresAt($now->modify('-2 months'));
        $manager->persist($gc4);

        // 5. Disabled
        $gc5 = $this->createGiftCard(
            7500,
            7500,
            GiftCardStatus::DISABLED,
            'MONKEY-5678-ABCD',
            'lucas.petit@email.com',
            'Lucas Petit',
            $now->modify('-1 month'),
            $users[4],
        );
        $manager->persist($gc5);

        // 6. Gift active (isGift, recipient info, message)
        $gc6 = $this->createGiftCard(
            5000,
            5000,
            GiftCardStatus::ACTIVE,
            'MONKEY-GIFT-HJ89',
            'emma.robert@email.com',
            'Emma Robert',
            $now->modify('-3 weeks'),
            $users[5],
        );
        $gc6->setIsGift(true);
        $gc6->setRecipientName('Hugo Richard');
        $gc6->setRecipientEmail('hugo.richard@email.com');
        $gc6->setGiftMessage('Joyeux anniversaire ! Profite bien du garage.');
        $gc6->setGiftEmailSentAt($now->modify('-3 weeks'));
        $manager->persist($gc6);

        // 7. Gift deferred (scheduledSendAt in 2 days, not yet sent)
        $gc7 = $this->createGiftCard(
            10000,
            10000,
            GiftCardStatus::ACTIVE,
            'MONKEY-WAIT-KM56',
            'camille.durand@email.com',
            'Camille Durand',
            $now->modify('-1 day'),
            $users[7],
        );
        $gc7->setIsGift(true);
        $gc7->setRecipientName('Alexis Moreau');
        $gc7->setRecipientEmail('alexis.moreau@email.com');
        $gc7->setGiftMessage('Pour ton prochain entretien !');
        $gc7->setScheduledSendAt($now->modify('+2 days'));
        $manager->persist($gc7);

        // 8. Admin-created (no stripe, no buyerUser)
        $gc8 = $this->createGiftCard(
            2500,
            2500,
            GiftCardStatus::ACTIVE,
            'MONKEY-ADMN-QR78',
            'admin@monkey-garage.fr',
            'Monkey Garage',
            $now->modify('-1 week'),
            null,
        );
        $manager->persist($gc8);
    }

    private function createGiftCard(
        int $initialAmountCents,
        int $remainingAmountCents,
        GiftCardStatus $status,
        string $code,
        string $buyerEmail,
        string $buyerName,
        \DateTimeImmutable $purchasedAt,
        ?User $buyerUser,
    ): GiftCard {
        $gc = new GiftCard();
        $gc->setInitialAmountCents($initialAmountCents);
        $gc->setRemainingAmountCents($remainingAmountCents);
        $gc->setStatus($status);
        $gc->setCode($code);
        $gc->setBuyerEmail($buyerEmail);
        $gc->setBuyerName($buyerName);
        $gc->setPurchasedAt($purchasedAt);
        $gc->setBuyerUser($buyerUser);
        $gc->setExpiresAt($gc->getExpiresAt() ?? $purchasedAt->modify('+1 year'));

        if (GiftCardStatus::PENDING_PAYMENT !== $status && null !== $buyerUser) {
            $gc->setStripePaymentIntentId('pi_fixture_gc_'.uniqid());
        }

        return $gc;
    }

    private function loadFaq(ObjectManager $manager): void
    {
        $items = [
            [
                'question' => 'Lors de ma réservation, on me demande de choisir un pont mais je ne sais pas lequel prendre ?',
                'answer' => 'Tous nos ponts 2 colonnes sont capables de lever un véhicule jusque 3,6 tonnes, ils sont utilisés pour réaliser toutes les opérations sur un véhicule standard. Le pont 4 colonnes peut lever un véhicule de 4,5 tonnes, il est utilisé pour travailler sur des utilitaires dont l\'empattement est inférieur à 4,6 mètres, sur des voitures anciennes dont le châssis est fragile ou pour réaliser une géométrie.',
            ],
            [
                'question' => 'Que dois-je emmener lors de ma réservation ?',
                'answer' => 'En plus de ton véhicule et des pièces (sauf si tu les as commandées chez nous), il est nécessaire d\'apporter tes équipements de protection individuels : chaussures de sécurité, lunettes de protection, gants anti-coupure, casquette ou casque de sécurité, vêtements de travail. Tout est cependant disponible à la location ou à l\'achat directement à l\'accueil.',
            ],
            [
                'question' => 'Que se passe-t-il si je finis avant le temps prévu dans ma réservation ?',
                'answer' => 'Si tu termines moins de 30 minutes avant la fin du temps réservé, nous t\'invitons à en profiter pour réaliser un maximum de vérifications sur ton véhicule afin de rentabiliser ce temps. Si tu termines plus de 30 minutes avant la fin du temps réservé, nous te fournirons un bon de réduction de 7 € par tranche de 30 minutes. Ce bon de réduction sera valable 1 an pour de prochaines réservations.',
            ],
            [
                'question' => 'Que se passe-t-il si je dépasse le temps prévu dans ma réservation ?',
                'answer' => 'Tout dépassement de temps est payant. Toute demi-heure entamée est due au tarif de 15 € la demi-heure (abonné ou non).',
            ],
            [
                'question' => 'Comment m\'assurer qu\'il y aura l\'outillage nécessaire pour réaliser les travaux dont j\'ai besoin ?',
                'answer' => 'Tu peux dans un premier temps consulter la liste du matériel disponible sur notre site. Si tu ne trouves pas ce qu\'il te faut, nous t\'invitons à nous contacter (via le formulaire de contact, par mail ou par téléphone) afin que nous puissions commander l\'outil en question. Nous t\'informerons alors de sa disponibilité pour que tu puisses réserver ton créneau.',
            ],
            [
                'question' => 'Que se passe-t-il si je fais une erreur ou que quelque chose casse après ma venue ?',
                'answer' => 'The Mechanic Monkey et son personnel ne sont pas responsables des travaux réalisés dans notre enceinte. Nous sommes uniquement responsables de la qualité et du bon fonctionnement des outils et machines qui sont à la disposition des clients. Si vous n\'êtes pas sûr de savoir faire correctement les réparations ou l\'entretien sur votre voiture, vous pouvez nous contacter afin d\'être mis en contact avec un professionnel partenaire.',
            ],
            [
                'question' => 'Comment se déroule l\'accueil quand je loue un emplacement ?',
                'answer' => 'Il est demandé de venir 10 minutes avant un créneau afin de pouvoir t\'installer correctement sans empiéter sur ton temps de location. Si c\'est ta première venue, nous nous assurerons que tu saches utiliser les outils de base, si besoin nous t\'expliquerons. Nous te guiderons pour positionner ta voiture sur l\'emplacement. Nous réglons le positionnement des bras de levage et effectuons la première levée afin de nous assurer que tout est stable.',
            ],
            [
                'question' => 'À quoi ai-je accès si je loue un emplacement avec établi uniquement ?',
                'answer' => 'En louant un emplacement avec établi, tu as accès à tout l\'outillage qui est disponible dans l\'atelier pendant le temps de la location hormis un pont élévateur. Il est strictement interdit de lever ton véhicule sur cet emplacement, même avec un cric et des chandelles. Si tu as besoin de lever ton véhicule, il faut réserver un emplacement avec pont élévateur.',
            ],
            [
                'question' => 'Est-ce que je peux venir si je n\'ai jamais fait de mécanique ?',
                'answer' => 'Cela dépend de l\'opération que tu souhaites réaliser. Par exemple, une vidange, un changement de plaquettes de freins ou des disques sont accessibles aux débutants qui ont quand même l\'habitude de bricoler. À l\'inverse, le changement de la distribution est réservé aux personnes qui ont l\'habitude de faire de la mécanique auto. Si tu souhaites être accompagné, tu peux faire une demande de réservation de coaching.',
            ],
            [
                'question' => 'Quel est l\'outillage disponible ?',
                'answer' => 'La liste de tout l\'outillage est disponible dans la section dédiée de notre site.',
            ],
            [
                'question' => 'À quoi ai-je accès si je loue un emplacement avec un pont élévateur ?',
                'answer' => 'En louant un emplacement avec un pont élévateur, tu as accès à tout l\'outillage qui est disponible dans l\'atelier pendant le temps de la location. Le tout sans supplément.',
            ],
        ];

        foreach ($items as $position => $item) {
            $faq = new Faq();
            $faq->setQuestion($item['question']);
            $faq->setAnswer($item['answer']);
            $faq->setPosition($position);
            $manager->persist($faq);
        }
    }
}
