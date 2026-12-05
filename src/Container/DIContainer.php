<?php
declare(strict_types=1);

namespace App\Container;

use App\Infrastructure\Database\Connection;
use App\Infrastructure\Repository\PDOUserRepository;
use App\Infrastructure\Repository\PDOProjectRepository;
use App\Infrastructure\Repository\PDOTaskRepository;
use App\Infrastructure\Repository\PDOCommentRepository;
use App\Infrastructure\Repository\PDOTaskHistoryRepository;
use App\Infrastructure\Repository\PDOMeetingRepository;
use App\Infrastructure\Repository\PDOMeetingTopicRepository;
use App\Application\Services\UserService;
use App\Application\Services\ProjectService;
use App\Application\Services\TaskService;
use App\Application\Services\MeetingService;
use App\Infrastructure\Repository\PDOBgComponentTypeRepository;
use App\Infrastructure\Repository\PDOBgAssetRepository;
use App\Infrastructure\Repository\PDOBgDatasetRepository;
use App\Infrastructure\Repository\PDOBgTemplateRepository;
use App\Infrastructure\Repository\PDOBgTemplateLayerRepository;
use App\Application\Services\BgAssetService;
use App\Application\Services\BgDatasetService;
use App\Application\Services\BgTemplateService;
use App\Application\Services\BgExportService;
use App\Infrastructure\Repository\PDOBgRulebookRepository;
use App\Infrastructure\Repository\PDOBgGlossaryRepository;
use App\Application\Services\BgRulebookService;
use App\Application\Services\BgBoxDielineService;
use App\Infrastructure\Repository\PDOBgSandboxRepository;
use App\Application\Services\BgSandboxService;
use App\Domain\Sandbox\SandboxStateSchema;
use App\Infrastructure\Http\LobbyPublishClient;
use App\Infrastructure\Mail\SmtpMailer;
use App\Infrastructure\Repository\PDOServiceInquiryRepository;
use App\Application\Services\ServiceInquiryService;
use PDO;

class DIContainer
{
    private array $services = [];
    private array $config;

    public function __construct(array $config)
    {
        $this->config = $config;
        $this->bootstrap();
    }

    private function bootstrap(): void
    {
        $this->services[PDO::class] = function() {
            $connection = new Connection($this->config['db']);
            return $connection->getPDO();
        };

        $this->services[PDOUserRepository::class] = function() {
            return new PDOUserRepository($this->get(PDO::class));
        };

        $this->services[PDOProjectRepository::class] = function() {
            return new PDOProjectRepository($this->get(PDO::class));
        };

        $this->services[PDOTaskRepository::class] = function() {
            return new PDOTaskRepository($this->get(PDO::class));
        };

        $this->services[PDOCommentRepository::class] = function() {
            return new PDOCommentRepository($this->get(PDO::class));
        };

        $this->services[PDOTaskHistoryRepository::class] = function() {
            return new PDOTaskHistoryRepository($this->get(PDO::class));
        };


        $this->services[UserService::class] = function() {
            return new UserService($this->get(PDOUserRepository::class));
        };

        $this->services[ProjectService::class] = function() {
            return new ProjectService($this->get(PDOProjectRepository::class));
        };

        $this->services[TaskService::class] = function() {
            return new TaskService(
                $this->get(PDOTaskRepository::class),
                $this->get(PDOTaskHistoryRepository::class),
                $this->get(PDOCommentRepository::class),
                $this->get(PDOProjectRepository::class)
            );
        };

        $this->services[PDOMeetingRepository::class] = function() {
            return new PDOMeetingRepository($this->get(PDO::class));
        };

        $this->services[PDOMeetingTopicRepository::class] = function() {
            return new PDOMeetingTopicRepository($this->get(PDO::class));
        };

        $this->services[MeetingService::class] = function() {
            return new MeetingService(
                $this->get(PDOMeetingRepository::class),
                $this->get(PDOMeetingTopicRepository::class)
            );
        };

        $this->services[PDOBgComponentTypeRepository::class] = function() {
            return new PDOBgComponentTypeRepository($this->get(PDO::class));
        };

        $this->services[PDOBgAssetRepository::class] = function() {
            return new PDOBgAssetRepository($this->get(PDO::class));
        };

        $this->services[PDOBgDatasetRepository::class] = function() {
            return new PDOBgDatasetRepository($this->get(PDO::class));
        };

        $this->services[PDOBgTemplateRepository::class] = function() {
            return new PDOBgTemplateRepository($this->get(PDO::class));
        };

        $this->services[PDOBgTemplateLayerRepository::class] = function() {
            return new PDOBgTemplateLayerRepository($this->get(PDO::class));
        };

        $this->services[PDOBgRulebookRepository::class] = function() {
            return new PDOBgRulebookRepository($this->get(PDO::class));
        };

        $this->services[PDOBgGlossaryRepository::class] = function() {
            return new PDOBgGlossaryRepository($this->get(PDO::class));
        };

        $this->services[BgAssetService::class] = function() {
            return new BgAssetService($this->get(PDOBgAssetRepository::class));
        };

        $this->services[BgDatasetService::class] = function() {
            return new BgDatasetService($this->get(PDOBgDatasetRepository::class));
        };

        $this->services[BgBoxDielineService::class] = function() {
            return new BgBoxDielineService();
        };

        $this->services[BgTemplateService::class] = function() {
            return new BgTemplateService(
                $this->get(PDOBgTemplateRepository::class),
                $this->get(PDOBgTemplateLayerRepository::class),
                $this->get(PDOBgComponentTypeRepository::class),
                $this->get(PDOBgRulebookRepository::class),
                $this->get(BgBoxDielineService::class)
            );
        };

        $this->services[BgExportService::class] = function() {
            return new BgExportService();
        };

        $this->services[SandboxStateSchema::class] = function() {
            return new SandboxStateSchema();
        };

        $this->services[PDOBgSandboxRepository::class] = function() {
            return new PDOBgSandboxRepository($this->get(PDO::class));
        };

        $this->services[LobbyPublishClient::class] = function() {
            return new LobbyPublishClient($this->config['lobby'] ?? []);
        };

        $this->services[BgSandboxService::class] = function() {
            return new BgSandboxService(
                $this->get(PDOBgSandboxRepository::class),
                $this->get(SandboxStateSchema::class),
                $this->get(LobbyPublishClient::class)
            );
        };

        $this->services[BgRulebookService::class] = function() {
            return new BgRulebookService(
                $this->get(PDOBgRulebookRepository::class),
                $this->get(PDOBgGlossaryRepository::class)
            );
        };

        $this->services[SmtpMailer::class] = function() {
            return new SmtpMailer($this->config['mail'] ?? []);
        };

        $this->services[PDOServiceInquiryRepository::class] = function() {
            return new PDOServiceInquiryRepository($this->get(PDO::class));
        };

        $this->services[ServiceInquiryService::class] = function() {
            return new ServiceInquiryService(
                $this->get(PDOServiceInquiryRepository::class),
                $this->get(SmtpMailer::class)
            );
        };
    }

    public function get(string $class)
    {
        if (!isset($this->services[$class])) {
            throw new \InvalidArgumentException("Service not found: " . $class);
        }

        if ($this->services[$class] instanceof \Closure) {
            $this->services[$class] = $this->services[$class]();
        }

        return $this->services[$class];
    }
}
