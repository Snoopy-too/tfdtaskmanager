<?php
declare(strict_types=1);

namespace App\Application\Services;

use App\Application\Exceptions\ValidationException;
use App\Domain\Entities\ServiceInquiry;
use App\Domain\Repositories\ServiceInquiryRepositoryInterface;

class ServiceInquiryService
{
    private ServiceInquiryRepositoryInterface $repository;

    public function __construct(ServiceInquiryRepositoryInterface $repository)
    {
        $this->repository = $repository;
    }

    /**
     * @param string[] $rawServices
     */
    public function submitInquiry(
        string $name,
        string $email,
        string $projectTitle,
        array $rawServices,
        string $stage,
        string $details
    ): ServiceInquiry {
        $name = trim($name);
        $email = trim($email);
        $projectTitle = trim($projectTitle);
        $stage = trim($stage);
        $details = trim($details);

        if ($name === '' || mb_strlen($name) > 100) {
            throw new ValidationException('Please enter your name (100 characters max).');
        }

        if ($email === '' || mb_strlen($email) > 191 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new ValidationException('Please provide a valid email address so we can reply.');
        }

        if (mb_strlen($projectTitle) > 150) {
            throw new ValidationException('Game or project title must be 150 characters or fewer.');
        }

        $services = [];
        foreach ($rawServices as $item) {
            if (!is_string($item)) {
                continue;
            }
            $slug = trim($item);
            if (array_key_exists($slug, ServiceInquiry::ALLOWED_SERVICES) && !in_array($slug, $services, true)) {
                $services[] = $slug;
            }
        }

        if (empty($services)) {
            throw new ValidationException('Please select at least one studio service you are interested in.');
        }

        if (!array_key_exists($stage, ServiceInquiry::ALLOWED_STAGES)) {
            $stage = 'concept';
        }

        if (mb_strlen($details) < 10) {
            throw new ValidationException('Please share a brief description of your game or project (at least 10 characters).');
        }

        if (mb_strlen($details) > 4000) {
            throw new ValidationException('Project description must be 4,000 characters or fewer.');
        }

        $inquiry = new ServiceInquiry(
            null,
            $name,
            $email,
            $projectTitle,
            $services,
            $stage,
            $details,
            ServiceInquiry::STATUS_NEW
        );

        return $this->repository->save($inquiry);
    }

    /**
     * @return ServiceInquiry[]
     */
    public function getAllInquiries(?string $status = null): array
    {
        if ($status !== null && !in_array($status, ServiceInquiry::ALLOWED_STATUSES, true)) {
            $status = null;
        }
        return $this->repository->findAll($status);
    }

    /**
     * @return array<string, int>
     */
    public function getStatusCounts(): array
    {
        return $this->repository->countByStatus();
    }

    public function updateInquiryStatus(int $id, string $status): void
    {
        if ($id <= 0) {
            throw new ValidationException('Invalid inquiry ID.');
        }

        if (!in_array($status, ServiceInquiry::ALLOWED_STATUSES, true)) {
            throw new ValidationException('Invalid inquiry status.');
        }

        $existing = $this->repository->findById($id);
        if (!$existing) {
            throw new ValidationException('Inquiry not found.');
        }

        $this->repository->updateStatus($id, $status);
    }

    public function deleteInquiry(int $id): void
    {
        if ($id <= 0) {
            throw new ValidationException('Invalid inquiry ID.');
        }
        $this->repository->delete($id);
    }
}
