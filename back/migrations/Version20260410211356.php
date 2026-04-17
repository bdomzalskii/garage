<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260410211356 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE gallery_category (id INT AUTO_INCREMENT NOT NULL, name VARCHAR(100) NOT NULL, slug VARCHAR(100) NOT NULL, position INT NOT NULL, UNIQUE INDEX UNIQ_33C1CB7A989D9B62 (slug), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE gallery_photo (id INT AUTO_INCREMENT NOT NULL, filename VARCHAR(255) NOT NULL, alt VARCHAR(255) DEFAULT NULL, position INT NOT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE gallery_photo_gallery_category (gallery_photo_id INT NOT NULL, gallery_category_id INT NOT NULL, INDEX IDX_8CC69A9F4B139E37 (gallery_photo_id), INDEX IDX_8CC69A9FFB4AD426 (gallery_category_id), PRIMARY KEY (gallery_photo_id, gallery_category_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE gallery_photo_gallery_category ADD CONSTRAINT FK_8CC69A9F4B139E37 FOREIGN KEY (gallery_photo_id) REFERENCES gallery_photo (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE gallery_photo_gallery_category ADD CONSTRAINT FK_8CC69A9FFB4AD426 FOREIGN KEY (gallery_category_id) REFERENCES gallery_category (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE gallery_photo_gallery_category DROP FOREIGN KEY FK_8CC69A9F4B139E37');
        $this->addSql('ALTER TABLE gallery_photo_gallery_category DROP FOREIGN KEY FK_8CC69A9FFB4AD426');
        $this->addSql('DROP TABLE gallery_category');
        $this->addSql('DROP TABLE gallery_photo');
        $this->addSql('DROP TABLE gallery_photo_gallery_category');
    }
}
