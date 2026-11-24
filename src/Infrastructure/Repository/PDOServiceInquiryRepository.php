<?php
declare(strict_types=1);

namespace App\Infrastructure\Repository;

use App\Domain\Entities\ServiceInquiry;
use App\Domain\Repositories\ServiceInquiryRepositoryInterface;
use PDO;

class PDOServiceInquiryRepository implements ServiceInquiryRepositoryInterface
{
    private PDO $pdo;

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    public function save(ServiceInquiry $inquiry): ServiceInquiry
    {
        $this->ensureTableExists();

        $servicesJson = json_encode($inquiry->getServices(), JSON_THROW_ON_ERROR);

        $stmt = $this->pdo->prepare("
            INSERT INTO service_inquiries (name, email, project_title, services_json, stage, details, status)
            VALUES (:name, :email, :project_title, :services_json, :stage, :details, :status)
        ");

        $stmt->execute([
            'name' => $inquiry->getName(),
            'email' => $inquiry->getEmail(),
            'project_title' => $inquiry->getProjectTitle(),
            'services_json' => $servicesJson,
            'stage' => $inquiry->getStage(),
            'details' => $inquiry->getDetails(),
            'status' => $inquiry->getStatus(),
        ]);

        $id = (int)$this->pdo->lastInsertId();

        return new ServiceInquiry(
            $id,
            $inquiry->getName(),
            $inquiry->getEmail(),
            $inquiry->getProjectTitle(),
            $inquiry->getServices(),
            $inquiry->getStage(),
            $inquiry->getDetails(),
            $inquiry->getStatus(),
            date('Y-m-d H:i:s')
        );
    }

    public function findById(int $id): ?ServiceInquiry
    {
        $this->ensureTableExists();

        $stmt = $this->pdo->prepare("SELECT * FROM service_inquiries WHERE id = :id LIMIT 1");
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();

        return $row ? $this->mapRowToEntity($row) : null;
    }

    /**
     * @return ServiceInquiry[]
     */
    public function findAll(?string $status = null): array
    {
        $this->ensureTableExists();

        if ($status !== null) {
            $stmt = $this->pdo->prepare("
                SELECT * FROM service_inquiries
                WHERE status = :status
                ORDER BY created_at DESC, id DESC
            ");
            $stmt->execute(['status' => $status]);
        } else {
            $stmt = $this->pdo->query("
                SELECT * FROM service_inquiries
                ORDER BY FIELD(status, 'New', 'Contacted', 'Archived'), created_at DESC, id DESC
            ");
        }

        $rows = $stmt->fetchAll();
        $inquiries = [];
        foreach ($rows as $row) {
            $inquiries[] = $this->mapRowToEntity($row);
        }
        return $inquiries;
    }

    public function updateStatus(int $id, string $status): void
    {
        $this->ensureTableExists();

        $stmt = $this->pdo->prepare("UPDATE service_inquiries SET status = :status WHERE id = :id");
        $stmt->execute([
            'status' => $status,
            'id' => $id,
        ]);
    }

    public function delete(int $id): void
    {
        $this->ensureTableExists();

        $stmt = $this->pdo->prepare("DELETE FROM service_inquiries WHERE id = :id");
        $stmt->execute(['id' => $id]);
    }

    /**
     * @return array<string, int>
     */
    public function countByStatus(): array
    {
        $this->ensureTableExists();

        $counts = [
            'all' => 0,
            ServiceInquiry::STATUS_NEW => 0,
            ServiceInquiry::STATUS_CONTACTED => 0,
            ServiceInquiry::STATUS_ARCHIVED => 0,
        ];

        $stmt = $this->pdo->query("SELECT status, COUNT(*) AS cnt FROM service_inquiries GROUP BY status");
        foreach ($stmt->fetchAll() as $row) {
            $status = (string)$row['status'];
            $cnt = (int)$row['cnt'];
            if (array_key_exists($status, $counts)) {
                $counts[$status] = $cnt;
            }
            $counts['all'] += $cnt;
        }

        return $counts;
    }

    /**
     * @param array<string, mixed> $row
     */
    private function mapRowToEntity(array $row): ServiceInquiry
    {
        $decoded = json_decode((string)($row['services_json'] ?? '[]'), true);
        $services = is_array($decoded) ? array_values(array_filter($decoded, 'is_string')) : [];

        return new ServiceInquiry(
            (int)$row['id'],
            (string)$row['name'],
            (string)$row['email'],
            (string)($row['project_title'] ?? ''),
            $services,
            (string)($row['stage'] ?? 'concept'),
            (string)($row['details'] ?? ''),
            (string)($row['status'] ?? ServiceInquiry::STATUS_NEW),
            (string)($row['created_at'] ?? '')
        );
    }

    private function ensureTableExists(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }

        $this->pdo->exec("
            CREATE TABLE IF NOT EXISTS `service_inquiries` (
                `id` INT AUTO_INCREMENT PRIMARY KEY,
                `name` VARCHAR(100) NOT NULL,
                `email` VARCHAR(191) NOT NULL,
                `project_title` VARCHAR(150) NOT NULL DEFAULT '',
                `services_json` JSON NOT NULL,
                `stage` VARCHAR(50) NOT NULL DEFAULT 'concept',
                `details` TEXT NOT NULL,
                `status` ENUM('New', 'Contacted', 'Archived') NOT NULL DEFAULT 'New',
                `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX `idx_service_inquiries_status` (`status`),
                INDEX `idx_service_inquiries_created` (`created_at`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $checked = true;
    }
}
