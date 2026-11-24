<?php
declare(strict_types=1);

namespace App\Domain\Repositories;

use App\Domain\Entities\ServiceInquiry;

interface ServiceInquiryRepositoryInterface
{
    public function save(ServiceInquiry $inquiry): ServiceInquiry;

    public function findById(int $id): ?ServiceInquiry;

    /**
     * @return ServiceInquiry[]
     */
    public function findAll(?string $status = null): array;

    public function updateStatus(int $id, string $status): void;

    public function delete(int $id): void;

    /**
     * @return array<string, int>
     */
    public function countByStatus(): array;
}
