<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260407120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Ajoute la pause déjeuner sur GarageSchedule et ExceptionalOpening, et isFullDay sur ExceptionalClosure';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE garage_schedule ADD break_start_time TIME DEFAULT NULL, ADD break_end_time TIME DEFAULT NULL');
        $this->addSql('ALTER TABLE exceptional_opening ADD break_start_time TIME DEFAULT NULL, ADD break_end_time TIME DEFAULT NULL');
        $this->addSql('ALTER TABLE exceptional_closure ADD is_full_day TINYINT(1) NOT NULL DEFAULT 1');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE garage_schedule DROP break_start_time, DROP break_end_time');
        $this->addSql('ALTER TABLE exceptional_opening DROP break_start_time, DROP break_end_time');
        $this->addSql('ALTER TABLE exceptional_closure DROP is_full_day');
    }
}
