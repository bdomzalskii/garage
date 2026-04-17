<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260409215138 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE gift_card (id INT AUTO_INCREMENT NOT NULL, code VARCHAR(16) DEFAULT NULL, initial_amount_cents INT NOT NULL, remaining_amount_cents INT NOT NULL, status VARCHAR(255) NOT NULL, buyer_email VARCHAR(180) NOT NULL, buyer_name VARCHAR(200) NOT NULL, is_gift TINYINT NOT NULL, recipient_name VARCHAR(200) DEFAULT NULL, recipient_email VARCHAR(180) DEFAULT NULL, gift_message LONGTEXT DEFAULT NULL, scheduled_send_at DATETIME DEFAULT NULL, gift_email_sent_at DATETIME DEFAULT NULL, stripe_payment_intent_id VARCHAR(255) DEFAULT NULL, purchased_at DATETIME NOT NULL, expires_at DATETIME DEFAULT NULL, created_at DATETIME NOT NULL, buyer_user_id INT DEFAULT NULL, UNIQUE INDEX UNIQ_E4696A8E77153098 (code), INDEX IDX_E4696A8E7C27AE3 (buyer_user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE gift_card_usage (id INT AUTO_INCREMENT NOT NULL, amount_cents INT NOT NULL, type VARCHAR(10) NOT NULL, created_at DATETIME NOT NULL, gift_card_id INT NOT NULL, reservation_id INT DEFAULT NULL, subscription_id INT DEFAULT NULL, INDEX IDX_452E685D2696A98F (gift_card_id), INDEX IDX_452E685DB83297E7 (reservation_id), INDEX IDX_452E685D9A1887DC (subscription_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE gift_card ADD CONSTRAINT FK_E4696A8E7C27AE3 FOREIGN KEY (buyer_user_id) REFERENCES `user` (id)');
        $this->addSql('ALTER TABLE gift_card_usage ADD CONSTRAINT FK_452E685D2696A98F FOREIGN KEY (gift_card_id) REFERENCES gift_card (id)');
        $this->addSql('ALTER TABLE gift_card_usage ADD CONSTRAINT FK_452E685DB83297E7 FOREIGN KEY (reservation_id) REFERENCES reservation (id)');
        $this->addSql('ALTER TABLE gift_card_usage ADD CONSTRAINT FK_452E685D9A1887DC FOREIGN KEY (subscription_id) REFERENCES subscription (id)');
        $this->addSql('ALTER TABLE reservation ADD gift_card_amount_cents INT DEFAULT 0 NOT NULL, ADD stripe_amount_cents INT DEFAULT 0 NOT NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE gift_card DROP FOREIGN KEY FK_E4696A8E7C27AE3');
        $this->addSql('ALTER TABLE gift_card_usage DROP FOREIGN KEY FK_452E685D2696A98F');
        $this->addSql('ALTER TABLE gift_card_usage DROP FOREIGN KEY FK_452E685DB83297E7');
        $this->addSql('ALTER TABLE gift_card_usage DROP FOREIGN KEY FK_452E685D9A1887DC');
        $this->addSql('DROP TABLE gift_card');
        $this->addSql('DROP TABLE gift_card_usage');
        $this->addSql('ALTER TABLE reservation DROP gift_card_amount_cents, DROP stripe_amount_cents');
    }
}
