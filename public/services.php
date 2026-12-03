<?php
declare(strict_types=1);

use App\Container\DIContainer;

if (!isset($container) || !($container instanceof DIContainer)) {
    $container = require __DIR__ . '/../src/bootstrap.php';
}

use App\Application\Exceptions\ValidationException;
use App\Application\Services\ServiceInquiryService;
use App\Domain\Entities\ServiceInquiry;
use App\Infrastructure\Security\SecurityHelper;
use App\Infrastructure\Security\SSOHelper;

SecurityHelper::initSession();

$isAdminPreview = SecurityHelper::isAdmin();
$csrfToken = SecurityHelper::generateCsrfToken();

$scriptBase = basename((string)($_SERVER['SCRIPT_NAME'] ?? 'services.php'));
$isPreviewQuery = isset($_GET['preview']) && $_GET['preview'] === 'services';
if ($scriptBase === 'services.php') {
    $formAction = 'services.php';
} elseif ($isPreviewQuery) {
    $formAction = 'index.php?preview=services';
} else {
    $formAction = 'index.php';
}

$tfdDomain = SSOHelper::getTfdDomain();
$homeUrl = 'https://' . $tfdDomain . '/';
$lobbyUrl = 'https://lobby.' . $tfdDomain . '/';

$inquiryError = '';
$inquirySuccess = '';
if (!empty($_SESSION['services_inquiry_success'])) {
    $inquirySuccess = (string)$_SESSION['services_inquiry_success'];
    unset($_SESSION['services_inquiry_success']);
}

$formData = [
    'name' => '',
    'email' => '',
    'project_title' => '',
    'services' => [],
    'stage' => 'concept',
    'details' => '',
];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && (($_POST['action'] ?? '') === 'submit_service_inquiry')) {
    $submittedToken = (string)($_POST['csrf_token'] ?? '');
    $honeypot = trim((string)($_POST['website_url'] ?? ''));

    $formData['name'] = trim((string)($_POST['name'] ?? ''));
    $formData['email'] = trim((string)($_POST['email'] ?? ''));
    $formData['project_title'] = trim((string)($_POST['project_title'] ?? ''));
    $rawServices = $_POST['services'] ?? [];
    $formData['services'] = is_array($rawServices) ? array_values(array_filter($rawServices, 'is_string')) : [];
    $formData['stage'] = trim((string)($_POST['stage'] ?? 'concept'));
    $formData['details'] = trim((string)($_POST['details'] ?? ''));

    if (!SecurityHelper::verifyCsrfToken($submittedToken)) {
        $inquiryError = 'Your session expired or the security token did not match. Please try submitting again.';
    } elseif ($honeypot !== '') {
        // Silently discard automated bot submissions
        $_SESSION['services_inquiry_success'] = 'Thank you! Your project inquiry has been received. Our team at The Flying Dutchmen Games will follow up shortly.';
        header('Location: ' . $formAction . '#quote-form', true, 303);
        exit();
    } else {
        $now = time();
        $windowSeconds = 900; // 15 minutes
        $maxAttempts = 3;
        $timestamps = array_values(array_filter(
            (array)($_SESSION['service_inquiry_timestamps'] ?? []),
            static fn($ts): bool => is_int($ts) && ($now - $ts) < $windowSeconds
        ));

        if (count($timestamps) >= $maxAttempts) {
            $inquiryError = 'You have submitted several inquiries recently. Please wait a few minutes before sending another request.';
        } else {
            try {
                /** @var ServiceInquiryService $inquiryService */
                $inquiryService = $container->get(ServiceInquiryService::class);
                $inquiryService->submitInquiry(
                    $formData['name'],
                    $formData['email'],
                    $formData['project_title'],
                    $formData['services'],
                    $formData['stage'],
                    $formData['details']
                );

                $timestamps[] = $now;
                $_SESSION['service_inquiry_timestamps'] = $timestamps;
                $_SESSION['services_inquiry_success'] = 'Thank you! Your project inquiry has been received. Our team at The Flying Dutchmen Games will review your details and reply by email.';

                header('Location: ' . $formAction . '#quote-form', true, 303);
                exit();
            } catch (ValidationException $e) {
                $inquiryError = $e->getMessage();
            } catch (\Throwable $e) {
                error_log('Service inquiry submission failed: ' . $e->getMessage());
                $inquiryError = 'We could not save your inquiry right now. Please try again in a moment.';
            }
        }
    }
}

$allowedServices = ServiceInquiry::ALLOWED_SERVICES;
$allowedStages = ServiceInquiry::ALLOWED_STAGES;

require __DIR__ . '/../templates/services_landing.php';
