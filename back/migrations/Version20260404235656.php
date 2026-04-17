<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260404235656 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE bridge (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(100) NOT NULL, type VARCHAR(255) NOT NULL, is_maintenance TINYINT NOT NULL, photo VARCHAR(255) DEFAULT NULL, description LONGTEXT DEFAULT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE equipment (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(150) NOT NULL, description LONGTEXT DEFAULT NULL, photo VARCHAR(255) DEFAULT NULL, quantity INT NOT NULL, type VARCHAR(255) NOT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE exceptional_closure (id INT AUTO_INCREMENT NOT NULL, start_datetime DATETIME NOT NULL, end_datetime DATETIME NOT NULL, reason VARCHAR(255) DEFAULT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE exceptional_opening (id INT AUTO_INCREMENT NOT NULL, start_datetime DATETIME NOT NULL, end_datetime DATETIME NOT NULL, reason VARCHAR(255) DEFAULT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE garage_schedule (id INT AUTO_INCREMENT NOT NULL, day_of_week SMALLINT NOT NULL, is_open TINYINT NOT NULL, open_time TIME DEFAULT NULL, close_time TIME DEFAULT NULL, UNIQUE INDEX unique_day_of_week (day_of_week), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE intervention (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(150) NOT NULL, description LONGTEXT DEFAULT NULL, estimated_duration INT DEFAULT NULL, difficulty VARCHAR(255) DEFAULT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE intervention_equipment (intervention_id INT NOT NULL, equipment_id INT NOT NULL, INDEX IDX_9CDAB4AA8EAE3863 (intervention_id), INDEX IDX_9CDAB4AA517FE9FE (equipment_id), PRIMARY KEY (intervention_id, equipment_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE reservation (id INT AUTO_INCREMENT NOT NULL, start_datetime DATETIME NOT NULL, end_datetime DATETIME NOT NULL, status VARCHAR(255) NOT NULL, hourly_rate INT NOT NULL, total_price INT NOT NULL, stripe_payment_id VARCHAR(255) DEFAULT NULL, stripe_payment_intent_id VARCHAR(255) DEFAULT NULL, admin_notes LONGTEXT DEFAULT NULL, created_at DATETIME NOT NULL, user_id INT NOT NULL, bridge_id INT NOT NULL, INDEX IDX_42C84955A76ED395 (user_id), INDEX IDX_42C849554948DF55 (bridge_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE reservation_intervention (reservation_id INT NOT NULL, intervention_id INT NOT NULL, INDEX IDX_B30965A9B83297E7 (reservation_id), INDEX IDX_B30965A98EAE3863 (intervention_id), PRIMARY KEY (reservation_id, intervention_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE subscription (id INT AUTO_INCREMENT NOT NULL, started_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, price_paid INT NOT NULL, stripe_payment_id VARCHAR(255) DEFAULT NULL, created_by VARCHAR(255) NOT NULL, user_id INT NOT NULL, INDEX IDX_A3C664D3A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE `user` (id INT AUTO_INCREMENT NOT NULL, email VARCHAR(180) NOT NULL, roles JSON NOT NULL, password VARCHAR(255) NOT NULL, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL, phone VARCHAR(20) DEFAULT NULL, address VARCHAR(255) DEFAULT NULL, city VARCHAR(100) DEFAULT NULL, postal_code VARCHAR(10) DEFAULT NULL, is_active TINYINT NOT NULL, created_at DATETIME NOT NULL, UNIQUE INDEX UNIQ_8D93D649E7927C74 (email), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE intervention_equipment ADD CONSTRAINT FK_9CDAB4AA8EAE3863 FOREIGN KEY (intervention_id) REFERENCES intervention (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE intervention_equipment ADD CONSTRAINT FK_9CDAB4AA517FE9FE FOREIGN KEY (equipment_id) REFERENCES equipment (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE reservation ADD CONSTRAINT FK_42C84955A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id)');
        $this->addSql('ALTER TABLE reservation ADD CONSTRAINT FK_42C849554948DF55 FOREIGN KEY (bridge_id) REFERENCES bridge (id)');
        $this->addSql('ALTER TABLE reservation_intervention ADD CONSTRAINT FK_B30965A9B83297E7 FOREIGN KEY (reservation_id) REFERENCES reservation (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE reservation_intervention ADD CONSTRAINT FK_B30965A98EAE3863 FOREIGN KEY (intervention_id) REFERENCES intervention (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE subscription ADD CONSTRAINT FK_A3C664D3A76ED395 FOREIGN KEY (user_id) REFERENCES `user` (id)');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE intervention_equipment DROP FOREIGN KEY FK_9CDAB4AA8EAE3863');
        $this->addSql('ALTER TABLE intervention_equipment DROP FOREIGN KEY FK_9CDAB4AA517FE9FE');
        $this->addSql('ALTER TABLE reservation DROP FOREIGN KEY FK_42C84955A76ED395');
        $this->addSql('ALTER TABLE reservation DROP FOREIGN KEY FK_42C849554948DF55');
        $this->addSql('ALTER TABLE reservation_intervention DROP FOREIGN KEY FK_B30965A9B83297E7');
        $this->addSql('ALTER TABLE reservation_intervention DROP FOREIGN KEY FK_B30965A98EAE3863');
        $this->addSql('ALTER TABLE subscription DROP FOREIGN KEY FK_A3C664D3A76ED395');
        $this->addSql('DROP TABLE bridge');
        $this->addSql('DROP TABLE equipment');
        $this->addSql('DROP TABLE exceptional_closure');
        $this->addSql('DROP TABLE exceptional_opening');
        $this->addSql('DROP TABLE garage_schedule');
        $this->addSql('DROP TABLE intervention');
        $this->addSql('DROP TABLE intervention_equipment');
        $this->addSql('DROP TABLE reservation');
        $this->addSql('DROP TABLE reservation_intervention');
        $this->addSql('DROP TABLE subscription');
        $this->addSql('DROP TABLE `user`');
    }
}
