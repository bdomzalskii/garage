<?php

namespace App\DataFixtures;

use App\Entity\Lift;
use App\Entity\Reservation;
use App\Entity\User;
use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Persistence\ObjectManager;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class AppFixtures extends Fixture
{
    private UserPasswordHasherInterface $hasher;

    public function __construct(UserPasswordHasherInterface $hasher)
    {
        $this->hasher = $hasher;
    }

    public function load(ObjectManager $manager): void
    {
        // 1. Création des Utilisateurs
        $admin = new User();
        $admin->setEmail('admin@garage.com');
        $admin->setRoles(['ROLE_ADMIN']);
        $admin->setIsSubscriber(false);
        $admin->setPassword($this->hasher->hashPassword($admin, 'password'));
        $manager->persist($admin);

        $client = new User();
        $client->setEmail('client@test.com');
        $client->setIsSubscriber(true);
        $client->setPassword($this->hasher->hashPassword($client, 'password'));
        $manager->persist($client);

        $randomUser = new User();
        $randomUser->setEmail('user@random.com');
        $randomUser->setIsSubscriber(false);
        $randomUser->setPassword($this->hasher->hashPassword($randomUser, 'password'));
        $manager->persist($randomUser);

        // 2. Création des Ponts
        $liftsData = [
            ['name' => 'Pont 1', 'type' => '2_COLUMN'],
            ['name' => 'Pont 2', 'type' => '2_COLUMN'],
            ['name' => 'Pont 3', 'type' => '2_COLUMN'],
            ['name' => 'Pont 4', 'type' => '2_COLUMN'],
            ['name' => 'Pont 5', 'type' => '2_COLUMN'],
            ['name' => 'Pont 6 (Géo)', 'type' => '4_COLUMN'],
        ];

        $lifts = [];
        foreach ($liftsData as $data) {
            $lift = new Lift();
            $lift->setName($data['name']);
            $lift->setType($data['type']);
            $lift->setIsUnderMaintenance(false);
            $manager->persist($lift);
            $lifts[] = $lift;
        }

        // 3. Génération des Réservations (24 Jan 2026 - 30 Jan 2026)
        $startDate = new \DateTime('2026-01-24 08:00:00');
        $endDate = new \DateTime('2026-01-30 19:00:00');
        
        // Utilisateurs pour les réservations
        $users = [$client, $randomUser];

        // Pour chaque jour
        for ($d = 0; $d < 7; $d++) {
            $currentDayStart = clone $startDate;
            $currentDayStart->modify("+$d days");
            
            // Pour chaque pont
            foreach ($lifts as $lift) {
                // On commence la journée à 8h
                $currentTime = clone $currentDayStart;
                $closingTime = (clone $currentTime)->setTime(19, 0, 0);

                while ($currentTime < $closingTime) {
                    // Décision aléatoire : Réserver ou laisser libre ?
                    // 60% de chance de réserver, mais on laisse des trous
                    $shouldBook = rand(0, 100) < 60;
                    
                    // Durée aléatoire : 1h (60), 1h30 (90), 2h (120)
                    $durations = [60, 90, 120];
                    $durationMin = $durations[array_rand($durations)];
                    
                    // Calcul de la fin
                    $resaEnd = clone $currentTime;
                    $resaEnd->modify("+$durationMin minutes");

                    if ($shouldBook && $resaEnd <= $closingTime) {
                        $reservation = new Reservation();
                        $reservation->setLift($lift);
                        $reservation->setUser($users[array_rand($users)]);
                        $reservation->setStartAt(\DateTimeImmutable::createFromMutable($currentTime));
                        $reservation->setEndAt(\DateTimeImmutable::createFromMutable($resaEnd));
                        
                        // Prix mock (approx 20€/h)
                        $price = ($durationMin / 60) * 20;
                        $reservation->setTotalPrice((string)$price);
                        
                        $manager->persist($reservation);
                        
                        // Avancer le temps à la fin de la résa
                        $currentTime = $resaEnd;
                        
                        // Ajouter potentiellement un petit trou après (15-30min) pour le réalisme
                        if (rand(0, 1)) {
                            $gap = rand(1, 2) * 15;
                            $currentTime->modify("+$gap minutes");
                        }

                    } else {
                        // Laisser un créneau libre de 30 min à 1h30
                        $freeTime = rand(2, 6) * 15; // 30 à 90 min
                        $currentTime->modify("+$freeTime minutes");
                    }
                    
                    // Alignement sur 15 min pour propreté
                    // (Optionnel mais mieux pour le visualiseur)
                }
            }
        }

        $manager->flush();
    }
}
