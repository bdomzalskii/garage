<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260409103237 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE exceptional_closure CHANGE is_full_day is_full_day TINYINT NOT NULL');
        $this->addSql('ALTER TABLE reservation DROP FOREIGN KEY `FK_42C84955545317D1`');
        $this->addSql('ALTER TABLE reservation ADD CONSTRAINT FK_42C84955545317D1 FOREIGN KEY (vehicle_id) REFERENCES vehicle (id)');
        $this->addSql('ALTER TABLE user ADD reset_token VARCHAR(64) DEFAULT NULL, ADD reset_token_expires_at DATETIME DEFAULT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_8D93D649D7C8DC19 ON user (reset_token)');
        $this->addSql('ALTER TABLE vehicle DROP FOREIGN KEY `FK_1B80E486A76ED395`');
        $this->addSql('ALTER TABLE vehicle CHANGE created_at created_at DATETIME NOT NULL');
        $this->addSql('ALTER TABLE vehicle ADD CONSTRAINT FK_1B80E486A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id)');
        $this->addSql('ALTER TABLE vehicle RENAME INDEX uniq_1b80e486385f984e TO UNIQ_1B80E486F5AA79D0');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE exceptional_closure CHANGE is_full_day is_full_day TINYINT DEFAULT 1 NOT NULL');
        $this->addSql('ALTER TABLE reservation DROP FOREIGN KEY FK_42C84955545317D1');
        $this->addSql('ALTER TABLE reservation ADD CONSTRAINT `FK_42C84955545317D1` FOREIGN KEY (vehicle_id) REFERENCES vehicle (id) ON DELETE SET NULL');
        $this->addSql('DROP INDEX UNIQ_8D93D649D7C8DC19 ON `user`');
        $this->addSql('ALTER TABLE `user` DROP reset_token, DROP reset_token_expires_at');
        $this->addSql('ALTER TABLE vehicle DROP FOREIGN KEY FK_1B80E486A76ED395');
        $this->addSql('ALTER TABLE vehicle CHANGE created_at created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\'');
        $this->addSql('ALTER TABLE vehicle ADD CONSTRAINT `FK_1B80E486A76ED395` FOREIGN KEY (user_id) REFERENCES user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE vehicle RENAME INDEX uniq_1b80e486f5aa79d0 TO UNIQ_1B80E486385F984E');
    }
}
