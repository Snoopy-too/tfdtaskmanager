<?php
declare(strict_types=1);

header('Content-Type: application/json');

$container = require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/api-datasets.php';
require_once __DIR__ . '/api-rulebooks.php';
require_once __DIR__ . '/api-sandboxes.php';

use App\Infrastructure\Security\SecurityHelper;
use App\Application\Services\BgTemplateService;
use App\Application\Services\BgAssetService;
use App\Application\Services\BgDatasetService;
use App\Application\Services\BgRulebookService;
use App\Application\Services\ProjectService;
use App\Application\Services\BgSandboxService;

// API requires active login session
SecurityHelper::initSession();
if (!SecurityHelper::isLoggedIn()) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized. Please login.']);
    exit;
}

$templateService = $container->get(BgTemplateService::class);
$assetService = $container->get(BgAssetService::class);
$datasetService = $container->get(BgDatasetService::class);
$rulebookService = $container->get(BgRulebookService::class);
$projectService = $container->get(ProjectService::class);
$sandboxService = $container->get(BgSandboxService::class);

$currentUserId = (int)($_SESSION['user_id'] ?? 0);
$action = $_GET['action'] ?? $_POST['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

try {
    switch ($action) {
        case 'load_canvas':
            if ($method !== 'GET') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $templateId = isset($_GET['template_id']) ? (int)$_GET['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }
            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }
            if (!$templateService->isTemplateLockedByOther($template, $currentUserId)) {
                $template = $templateService->upgradeLegacyBoxDielineIfNeeded($template);
            }
            $canvasJson = $template->getCanvasJson();
            if (is_string($canvasJson)) {
                $canvasJson = str_replace('"alphabetical"', '"alphabetic"', $canvasJson);
            }
            echo json_encode([
                'canvas_json' => $canvasJson,
                'width' => $template->getCanvasWidthPx(),
                'height' => $template->getCanvasHeightPx(),
                'bleed_mm' => $template->getBleedMm(),
                'safe_margin_mm' => $template->getSafeMarginMm(),
                'dataset_id' => $template->getDatasetId()
            ]);
            break;

        case 'save_canvas':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            
            // Check CSRF - prefer POST body field, fall back to request header.
            // Note: getallheaders() is not available in CGI mode; use $_SERVER instead.
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            
            // Security check: Verify that the template is not locked by another user
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }
            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }
            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                http_response_code(423); // Locked
                echo json_encode(['error' => 'Template is currently locked for editing by another user.']);
                exit;
            }

            $canvasJson = $_POST['canvas_json'] ?? '';
            if (is_string($canvasJson)) {
                $canvasJson = str_replace('"alphabetical"', '"alphabetic"', $canvasJson);
            }
            $layersRaw = $_POST['layers'] ?? '[]';
            
            $layers = json_decode($layersRaw, true);
            if (!is_array($layers)) {
                throw new \InvalidArgumentException('Invalid layers format.');
            }

            $templateService->saveCanvas($templateId, $canvasJson, $layers);
            if (!empty($_POST['thumbnail']) && is_string($_POST['thumbnail'])) {
                if (preg_match('/^data:image\/(jpeg|png|webp);base64,(.+)$/', $_POST['thumbnail'], $matches)) {
                    $imgRaw = base64_decode($matches[2]);
                    if ($imgRaw !== false && strlen($imgRaw) > 0) {
                        $projDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'board-game-studio' . DIRECTORY_SEPARATOR . $template->getProjectId();
                        if (!is_dir($projDir)) {
                            @mkdir($projDir, 0755, true);
                        }
                        $targetThumb = $projDir . DIRECTORY_SEPARATOR . 'tpl_thumb_' . $templateId . '.jpg';
                        @file_put_contents($targetThumb, $imgRaw);
                    }
                }
            }
            echo json_encode(['success' => true]);
            break;

        case 'cache_template_thumbnail':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }
            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }
            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Access denied.']);
                exit;
            }
            $thumbData = $_POST['thumbnail'] ?? '';
            if (is_string($thumbData) && preg_match('/^data:image\/(jpeg|png|webp);base64,(.+)$/', $thumbData, $matches)) {
                $imgRaw = base64_decode($matches[2]);
                if ($imgRaw !== false && strlen($imgRaw) > 0) {
                    $projDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'board-game-studio' . DIRECTORY_SEPARATOR . $template->getProjectId();
                    if (!is_dir($projDir)) {
                        @mkdir($projDir, 0755, true);
                    }
                    $targetThumb = $projDir . DIRECTORY_SEPARATOR . 'tpl_thumb_' . $templateId . '.jpg';
                    @file_put_contents($targetThumb, $imgRaw);
                    echo json_encode(['success' => true, 'url' => '../uploads/board-game-studio/' . $template->getProjectId() . '/tpl_thumb_' . $templateId . '.jpg']);
                    exit;
                }
            }
            echo json_encode(['error' => 'Invalid image payload.']);
            break;

        case 'heartbeat_lock':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                echo json_encode(['success' => false, 'locked' => true]);
                exit;
            }

            $success = $templateService->acquireOrRefreshLock($templateId, $currentUserId);
            echo json_encode(['success' => $success, 'locked' => !$success]);
            break;

        case 'release_lock':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if ($template) {
                $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
                if (!$project) {
                    http_response_code(404);
                    echo json_encode(['error' => 'Template not found or access denied.']);
                    exit;
                }
            }

            $templateService->releaseLock($templateId, $currentUserId);
            echo json_encode(['success' => true]);
            break;

        case 'list_assets':
            if ($method !== 'GET') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $projectId = isset($_GET['project_id']) && (int)$_GET['project_id'] > 0 ? (int)$_GET['project_id'] : null;
            if ($projectId !== null) {
                $project = $projectService->getProjectById($projectId, $currentUserId);
                if (!$project) {
                    echo json_encode([]);
                    exit;
                }
            }
            $assetService->normalizeAllProjectSvgs($projectId);
            $assets = $assetService->getAssetsByProject($projectId, true);
            
            $formatted = [];
            foreach ($assets as $asset) {
                $folder = ($asset->getProjectId() === null ? 'global' : (string)$asset->getProjectId());
                $url = '../uploads/board-game-studio/' . $folder . '/' . $asset->getStoredFilename();

                // If global asset file is missing in upload folder on disk, fallback to built-in icons directory
                if ($asset->getProjectId() === null) {
                    $uploadPath = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'board-game-studio' . DIRECTORY_SEPARATOR . 'global' . DIRECTORY_SEPARATOR . $asset->getStoredFilename();
                    if (!file_exists($uploadPath)) {
                        $builtInPath = __DIR__ . DIRECTORY_SEPARATOR . 'icons' . DIRECTORY_SEPARATOR . $asset->getOriginalFilename();
                        if (file_exists($builtInPath)) {
                            $url = 'icons/' . $asset->getOriginalFilename();
                        }
                    }
                }

                $formatted[] = [
                    'id' => $asset->getId(),
                    'original_filename' => $asset->getOriginalFilename(),
                    'stored_filename' => $asset->getStoredFilename(),
                    'mime_type' => $asset->getMimeType(),
                    'file_size_bytes' => $asset->getFileSizeBytes(),
                    'tag' => $asset->getTag(),
                    'url' => $url
                ];
            }
            echo json_encode($formatted);
            break;

        case 'list_templates':
            if ($method !== 'GET') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $projectId = isset($_GET['project_id']) ? (int)$_GET['project_id'] : 0;
            $excludeId = isset($_GET['exclude_id']) ? (int)$_GET['exclude_id'] : 0;
            $project = $projectService->getProjectById($projectId, $currentUserId);
            if (!$project) {
                echo json_encode([]);
                exit;
            }
            $templates = $templateService->getTemplatesByProject($projectId);
            
            $formatted = [];
            foreach ($templates as $t) {
                if ($t->getId() === $excludeId) {
                    continue;
                }
                $formatted[] = [
                    'id' => $t->getId(),
                    'name' => $t->getName(),
                    'width' => $t->getCanvasWidthPx(),
                    'height' => $t->getCanvasHeightPx(),
                    'component_type_id' => $t->getComponentTypeId()
                ];
            }
            echo json_encode($formatted);
            break;

        case 'bind_template_dataset':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $datasetId = (isset($_POST['dataset_id']) && $_POST['dataset_id'] !== '' && $_POST['dataset_id'] !== 'null' && $_POST['dataset_id'] !== '0') ? (int)$_POST['dataset_id'] : null;

            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                http_response_code(423);
                echo json_encode(['error' => 'Template is currently locked by another user.']);
                exit;
            }

            $updatedTemplate = $templateService->updateTemplate(
                $templateId,
                $template->getName(),
                $template->getBleedMm(),
                $template->getSafeMarginMm(),
                $datasetId
            );

            $datasetData = null;
            if ($datasetId) {
                $datasetObj = $datasetService->getDatasetById($datasetId);
                if ($datasetObj) {
                    $datasetData = [
                        'id' => $datasetObj->getId(),
                        'name' => $datasetObj->getName(),
                        'columnMap' => $datasetObj->getColumnMap(),
                        'rowData' => $datasetObj->getRowData()
                    ];
                }
            }

            echo json_encode([
                'success' => true,
                'dataset_id' => $updatedTemplate->getDatasetId(),
                'dataset' => $datasetData
            ]);
            break;

        case 'update_template_row_filter':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $rowFilter = trim($_POST['row_filter'] ?? '');
            if ($rowFilter === '') {
                $rowFilter = null;
            }

            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            $templateService->updateTemplateRowFilter($templateId, $rowFilter);

            echo json_encode([
                'success' => true,
                'row_filter' => $rowFilter
            ]);
            break;

        case 'rename_template':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $newName = trim($_POST['name'] ?? '');

            if (empty($newName)) {
                http_response_code(400);
                echo json_encode(['error' => 'Template name is required.']);
                exit;
            }

            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                http_response_code(423);
                echo json_encode(['error' => 'Template is currently locked by another user.']);
                exit;
            }

            $updatedTemplate = $templateService->updateTemplate(
                $templateId,
                $newName,
                $template->getBleedMm(),
                $template->getSafeMarginMm(),
                $template->getDatasetId()
            );

            echo json_encode([
                'success' => true,
                'id' => $updatedTemplate->getId(),
                'name' => $updatedTemplate->getName()
            ]);
            break;

        case 'toggle_orientation':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                http_response_code(423);
                echo json_encode(['error' => 'Template is currently locked by another user.']);
                exit;
            }

            $targetOrientation = $_POST['target_orientation'] ?? '';
            $curW = $template->getCanvasWidthPx();
            $curH = $template->getCanvasHeightPx();

            if ($targetOrientation === 'landscape') {
                $newW = max($curW, $curH);
                $newH = min($curW, $curH);
            } elseif ($targetOrientation === 'portrait') {
                $newW = min($curW, $curH);
                $newH = max($curW, $curH);
            } else {
                // Toggle / swap
                $newW = $curH;
                $newH = $curW;
            }

            $updatedTemplate = $templateService->updateTemplateDimensions($templateId, $newW, $newH);

            echo json_encode([
                'success' => true,
                'id' => $updatedTemplate->getId(),
                'canvasWidth' => $updatedTemplate->getCanvasWidthPx(),
                'canvasHeight' => $updatedTemplate->getCanvasHeightPx(),
                'orientation' => ($updatedTemplate->getCanvasWidthPx() > $updatedTemplate->getCanvasHeightPx()) ? 'landscape' : 'portrait'
            ]);
            break;

        case 'resize_template':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                http_response_code(423);
                echo json_encode(['error' => 'Template is currently locked by another user.']);
                exit;
            }

            $widthPx = isset($_POST['width_px']) ? (int)$_POST['width_px'] : 0;
            $heightPx = isset($_POST['height_px']) ? (int)$_POST['height_px'] : 0;

            if ($widthPx <= 0 && isset($_POST['width_mm'])) {
                $widthPx = \App\Domain\Entities\BgTemplate::mmToPx((float)$_POST['width_mm']);
            }
            if ($heightPx <= 0 && isset($_POST['height_mm'])) {
                $heightPx = \App\Domain\Entities\BgTemplate::mmToPx((float)$_POST['height_mm']);
            }

            if ($widthPx <= 0 || $heightPx <= 0) {
                http_response_code(422);
                echo json_encode(['error' => 'Width and height must be positive numbers.']);
                exit;
            }

            $updatedTemplate = $templateService->updateTemplateDimensions($templateId, $widthPx, $heightPx);

            echo json_encode([
                'success' => true,
                'id' => $updatedTemplate->getId(),
                'canvasWidth' => $updatedTemplate->getCanvasWidthPx(),
                'canvasHeight' => $updatedTemplate->getCanvasHeightPx(),
                'widthMm' => round(\App\Domain\Entities\BgTemplate::pxToMm($updatedTemplate->getCanvasWidthPx()), 1),
                'heightMm' => round(\App\Domain\Entities\BgTemplate::pxToMm($updatedTemplate->getCanvasHeightPx()), 1),
                'orientation' => ($updatedTemplate->getCanvasWidthPx() > $updatedTemplate->getCanvasHeightPx()) ? 'landscape' : 'portrait'
            ]);
            break;

        case 'generate_box_dieline':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Template not found or access denied.']);
                exit;
            }

            if ($templateService->isTemplateLockedByOther($template, $currentUserId)) {
                http_response_code(423);
                echo json_encode(['error' => 'Template is currently locked by another user.']);
                exit;
            }

            $boxService = $templateService->getBoxDielineService();
            $config = $boxService->validateConfig([
                'box_type'            => $_POST['box_type'] ?? 'double_wall_tray',
                'box_part'            => $_POST['box_part'] ?? 'base',
                'box_dim_mode'        => $_POST['box_dim_mode'] ?? 'usable_cavity',
                'box_width_mm'        => $_POST['box_width_mm'] ?? 120,
                'box_length_mm'       => $_POST['box_length_mm'] ?? 160,
                'box_height_mm'       => $_POST['box_height_mm'] ?? 40,
                'box_stock_mm'        => $_POST['box_stock_mm'] ?? 0.6,
                'box_lid_height_mode' => $_POST['box_lid_height_mode'] ?? 'full_coverage',
                'box_clearance_mm'    => $_POST['box_clearance_mm'] ?? null,
                'box_show_labels'     => isset($_POST['box_show_labels']) ? ($_POST['box_show_labels'] === '1' || $_POST['box_show_labels'] === 'true') : true,
                'box_fill_style'      => $_POST['box_fill_style'] ?? 'stencil',
            ]);

            $piece = ($config['boxPart'] === 'lid') ? 'lid' : 'base';
            $geom = $boxService->calculateGeometry($config, $piece);
            $payload = $boxService->buildFabricCanvasPayload($geom);
            $decodedPayload = json_decode($payload['canvasJson'], true);

            $updatedTemplate = $templateService->updateTemplateDimensions(
                $templateId,
                (int)$geom['canvasWidthPx'],
                (int)$geom['canvasHeightPx']
            );

            echo json_encode([
                'success'      => true,
                'id'           => $updatedTemplate->getId(),
                'canvasWidth'  => $updatedTemplate->getCanvasWidthPx(),
                'canvasHeight' => $updatedTemplate->getCanvasHeightPx(),
                'widthMm'      => $geom['flatWidthMm'],
                'heightMm'     => $geom['flatHeightMm'],
                'orientation'  => ($updatedTemplate->getCanvasWidthPx() > $updatedTemplate->getCanvasHeightPx()) ? 'landscape' : 'portrait',
                'boxConfig'    => $geom,
                'dielineObjects' => $decodedPayload['objects'] ?? []
            ]);
            break;

        case 'create_companion_box_template':
            if ($method !== 'POST') {
                throw new \InvalidArgumentException('Method not allowed.');
            }
            $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
            $token = $_POST['csrf_token'] ?? $headerToken;
            if (!SecurityHelper::verifyCsrfToken($token)) {
                http_response_code(403);
                echo json_encode(['error' => 'CSRF verification failed.']);
                exit;
            }

            $templateId = isset($_POST['template_id']) ? (int)$_POST['template_id'] : 0;
            $template = $templateService->getTemplateById($templateId);
            if (!$template) {
                http_response_code(404);
                echo json_encode(['error' => 'Source template not found.']);
                exit;
            }

            $project = $projectService->getProjectById($template->getProjectId(), $currentUserId);
            if (!$project) {
                http_response_code(404);
                echo json_encode(['error' => 'Project not found or access denied.']);
                exit;
            }

            $targetPiece = (isset($_POST['box_part']) && $_POST['box_part'] === 'base') ? 'base' : 'lid';
            $baseName = (string)preg_replace('/\s*(\[(Base|Lid)\s+[^\]]+\]|\((Bottom Base|Top Lid)\))\s*$/i', '', $template->getName());
            $baseName = trim($baseName) !== '' ? trim($baseName) : $template->getName();

            $wMm = isset($_POST['box_width_mm']) ? (float)$_POST['box_width_mm'] : 120.0;
            $lMm = isset($_POST['box_length_mm']) ? (float)$_POST['box_length_mm'] : 160.0;
            $hMm = isset($_POST['box_height_mm']) ? (float)$_POST['box_height_mm'] : 40.0;
            $stockMm = isset($_POST['box_stock_mm']) ? (float)$_POST['box_stock_mm'] : 0.6;
            $dimMode = $_POST['box_dim_mode'] ?? 'usable_cavity';
            $lidHeightMode = $_POST['box_lid_height_mode'] ?? 'full_coverage';
            $boxType = $_POST['box_type'] ?? 'double_wall_tray';
            $cMm = isset($_POST['box_clearance_mm']) && $_POST['box_clearance_mm'] !== ''
                ? (float)$_POST['box_clearance_mm']
                : \App\Application\Services\BgBoxDielineService::calculateRecommendedClearance((string)$boxType, $stockMm);

            $scoreDims = \App\Application\Services\BgBoxDielineService::calculateBaseScoreDimensions(
                (string)$boxType,
                $wMm,
                $lMm,
                $hMm,
                $stockMm,
                (string)$dimMode
            );
            $effW = ($targetPiece === 'lid') ? round($scoreDims['baseScoreW'] + 2.0 * $cMm, 1) : $scoreDims['baseScoreW'];
            $effL = ($targetPiece === 'lid') ? round($scoreDims['baseScoreL'] + 2.0 * $cMm, 1) : $scoreDims['baseScoreL'];
            $effH = ($targetPiece === 'lid')
                ? \App\Application\Services\BgBoxDielineService::calculateLidEffectiveHeight($scoreDims['baseScoreH'], $stockMm, (string)$lidHeightMode)
                : $scoreDims['baseScoreH'];
            $pieceLabel = ($targetPiece === 'lid') ? "Lid {$effW}x{$effL}x{$effH}mm" : "Base {$effW}x{$effL}x{$effH}mm";
            $companionName = "{$baseName} [{$pieceLabel}]";

            $companionTemplate = $templateService->createBoxTemplate(
                $template->getProjectId(),
                $template->getComponentTypeId(),
                $companionName,
                $template->getBleedMm(),
                $template->getSafeMarginMm(),
                $template->getDatasetId(),
                $currentUserId,
                [
                    'box_type'            => $boxType,
                    'box_part'            => $targetPiece,
                    'box_dim_mode'        => $dimMode,
                    'box_width_mm'        => $wMm,
                    'box_length_mm'       => $lMm,
                    'box_height_mm'       => $hMm,
                    'box_stock_mm'        => $stockMm,
                    'box_lid_height_mode' => $lidHeightMode,
                    'box_clearance_mm'    => $cMm,
                    'box_show_labels'     => isset($_POST['box_show_labels']) ? ($_POST['box_show_labels'] === '1' || $_POST['box_show_labels'] === 'true') : true,
                    'box_fill_style'      => $_POST['box_fill_style'] ?? 'stencil',
                ]
            );

            echo json_encode([
                'success'      => true,
                'templateId'   => $companionTemplate->getId(),
                'templateName' => $companionTemplate->getName(),
                'piece'        => $targetPiece,
            ]);
            break;

        default:
            if (!handleDatasetApiAction($action, $method, $datasetService, $projectService) && !handleRulebookApiAction($action, $method, $rulebookService, $projectService) && !handleSandboxApiAction($action, $method, $sandboxService, $projectService)) {
                http_response_code(400);
                echo json_encode(['error' => 'Invalid action or route.']);
            }
            break;
    }
} catch (\Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}
