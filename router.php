<?php
declare(strict_types=1);

/**
 * Built-in PHP Server Router for Tasks
 *
 * Serves webroot files from public/ and static user uploads from uploads/.
 * Works both with `-t public router.php` (preferred) and legacy `router.php`
 * invoked from the repository root.
 */

$publicDir = realpath(__DIR__ . '/public');
$uploadsDir = realpath(__DIR__ . '/uploads');
$docRoot = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');

$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
$path = rawurldecode($uri);

$serveStatic = static function (string $filePath): void {
    $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
    $mimeMap = [
        'css'   => 'text/css; charset=utf-8',
        'js'    => 'application/javascript; charset=utf-8',
        'mjs'   => 'application/javascript; charset=utf-8',
        'json'  => 'application/json; charset=utf-8',
        'svg'   => 'image/svg+xml',
        'png'   => 'image/png',
        'jpg'   => 'image/jpeg',
        'jpeg'  => 'image/jpeg',
        'gif'   => 'image/gif',
        'webp'  => 'image/webp',
        'ico'   => 'image/x-icon',
        'woff'  => 'font/woff',
        'woff2' => 'font/woff2',
        'ttf'   => 'font/ttf',
        'pdf'   => 'application/pdf',
    ];
    $mime = $mimeMap[$ext] ?? (function_exists('mime_content_type') ? (mime_content_type($filePath) ?: 'application/octet-stream') : 'application/octet-stream');
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string)filesize($filePath));
    readfile($filePath);
    exit;
};

// 1. Serve uploaded assets from uploads/ (read-only static files, never execute PHP or dotfiles)
if ($uploadsDir !== false && str_starts_with($path, '/uploads/')) {
    $rel = substr($path, strlen('/uploads'));
    $candidate = realpath($uploadsDir . $rel);
    if (
        $candidate !== false
        && str_starts_with($candidate, $uploadsDir . DIRECTORY_SEPARATOR)
        && is_file($candidate)
        && !str_starts_with(basename($candidate), '.')
        && !preg_match('/\.(php|phtml|phar)$/i', $candidate)
    ) {
        $serveStatic($candidate);
    }
    http_response_code(404);
    exit;
}

// 2. Resolve requests inside public/
if ($publicDir !== false) {
    $normalizedPath = ($path === '' || $path === '/') ? '/index.php' : $path;
    $candidate = realpath($publicDir . $normalizedPath);

    if ($candidate !== false && ($candidate === $publicDir || str_starts_with($candidate, $publicDir . DIRECTORY_SEPARATOR))) {
        if (is_dir($candidate) && is_file($candidate . DIRECTORY_SEPARATOR . 'index.php')) {
            $candidate = $candidate . DIRECTORY_SEPARATOR . 'index.php';
            $normalizedPath = rtrim($normalizedPath, '/') . '/index.php';
        }

        if (is_file($candidate) && !str_starts_with(basename($candidate), '.')) {
            // Native fast path when started with `-t public router.php`
            if ($docRoot === $publicDir) {
                return false;
            }

            // Fallback path when started without `-t public`
            if (strtolower(pathinfo($candidate, PATHINFO_EXTENSION)) === 'php') {
                $_SERVER['SCRIPT_NAME'] = $normalizedPath;
                $_SERVER['PHP_SELF'] = $normalizedPath;
                $_SERVER['SCRIPT_FILENAME'] = $candidate;
                chdir(dirname($candidate));
                require $candidate;
                exit;
            }

            $serveStatic($candidate);
        }
    }
}

http_response_code(404);
echo '404 Not Found';
exit;
