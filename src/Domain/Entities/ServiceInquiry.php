<?php
declare(strict_types=1);

namespace App\Domain\Entities;

final class ServiceInquiry
{
    public const STATUS_NEW = 'New';
    public const STATUS_CONTACTED = 'Contacted';
    public const STATUS_ARCHIVED = 'Archived';

    /** @var array<string, string> */
    public const ALLOWED_SERVICES = [
        'components' => 'Custom Board Game Components',
        'prototyping' => 'Full Tabletop Prototype',
        'online_playtest' => 'Online Multiplayer Version',
        'rulebook' => 'Rulebook / Walkthrough Layout',
    ];

    /** @var array<string, string> */
    public const ALLOWED_STAGES = [
        'concept' => 'Early Concept / Idea',
        'early_playtest' => 'Playable Draft / Playtesting',
        'art_layout' => 'Art, Layout & Rulebook Polish',
        'pre_production' => 'Pre-Production & Print Prep',
    ];

    /** @var string[] */
    public const ALLOWED_STATUSES = [
        self::STATUS_NEW,
        self::STATUS_CONTACTED,
        self::STATUS_ARCHIVED,
    ];

    private ?int $id;
    private string $name;
    private string $email;
    private string $projectTitle;
    /** @var string[] */
    private array $services;
    private string $stage;
    private string $details;
    private string $status;
    private string $createdAt;

    /**
     * @param string[] $services
     */
    public function __construct(
        ?int $id,
        string $name,
        string $email,
        string $projectTitle,
        array $services,
        string $stage,
        string $details,
        string $status = self::STATUS_NEW,
        string $createdAt = ''
    ) {
        $this->id = $id;
        $this->name = $name;
        $this->email = $email;
        $this->projectTitle = $projectTitle;
        $this->services = array_values($services);
        $this->stage = $stage;
        $this->details = $details;
        $this->status = $status;
        $this->createdAt = $createdAt;
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function getProjectTitle(): string
    {
        return $this->projectTitle;
    }

    /**
     * @return string[]
     */
    public function getServices(): array
    {
        return $this->services;
    }

    /**
     * @return string[]
     */
    public function getServiceLabels(): array
    {
        $labels = [];
        foreach ($this->services as $slug) {
            if (isset(self::ALLOWED_SERVICES[$slug])) {
                $labels[] = self::ALLOWED_SERVICES[$slug];
            }
        }
        return $labels;
    }

    public function getStage(): string
    {
        return $this->stage;
    }

    public function getStageLabel(): string
    {
        return self::ALLOWED_STAGES[$this->stage] ?? $this->stage;
    }

    public function getDetails(): string
    {
        return $this->details;
    }

    public function getStatus(): string
    {
        return $this->status;
    }

    public function getCreatedAt(): string
    {
        return $this->createdAt;
    }
}
