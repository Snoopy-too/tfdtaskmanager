<?php
declare(strict_types=1);

namespace App\Infrastructure\Mail;

/**
 * Minimal stdlib SMTP client (STARTTLS + AUTH LOGIN).
 * Uses config['mail'] if provided, falling back to sibling ../home/.env EMAIL_USER / EMAIL_PASSWORD.
 */
class SmtpMailer
{
    private string $host;
    private int $port;
    private string $username;
    private string $password;
    private string $from;
    private string $to;

    public function __construct(array $mailConfig = [])
    {
        $fallback = self::loadHomeEnvCredentials();

        $this->host = (string)($mailConfig['host'] ?? 'smtp.gmail.com');
        $this->port = (int)($mailConfig['port'] ?? 587);
        $this->username = trim((string)($mailConfig['username'] ?? $fallback['user']));
        $this->password = trim((string)($mailConfig['password'] ?? $fallback['pass']));
        $this->from = trim((string)($mailConfig['from'] ?? $this->username));
        $this->to = trim((string)($mailConfig['to'] ?? $this->username));
    }

    public function isConfigured(): bool
    {
        return $this->host !== '' && $this->username !== '' && $this->password !== '' && $this->to !== '';
    }

    public function getDefaultRecipient(): string
    {
        return $this->to;
    }

    public function send(string $subject, string $body, ?string $replyTo = null, ?string $to = null): void
    {
        $recipient = trim($to ?? $this->to);
        if (!$this->isConfigured() || $recipient === '') {
            error_log('SmtpMailer: mail credentials or recipient not configured; skipping email.');
            return;
        }

        $socket = @stream_socket_client(
            sprintf('tcp://%s:%d', $this->host, $this->port),
            $errno,
            $errstr,
            10
        );
        if (!is_resource($socket)) {
            throw new \RuntimeException(sprintf('SMTP connect failed (%d): %s', $errno, $errstr));
        }

        stream_set_timeout($socket, 10);

        try {
            $this->expect($socket, [220]);
            $this->command($socket, 'EHLO tasks.theflyingdutchmen.games', [250]);

            if ($this->port === 587) {
                $this->command($socket, 'STARTTLS', [220]);
                if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    throw new \RuntimeException('SMTP STARTTLS negotiation failed.');
                }
                $this->command($socket, 'EHLO tasks.theflyingdutchmen.games', [250]);
            }

            $this->command($socket, 'AUTH LOGIN', [334]);
            $this->command($socket, base64_encode($this->username), [334]);
            $this->command($socket, base64_encode($this->password), [235]);

            $this->command($socket, 'MAIL FROM:<' . $this->sanitizeHeader($this->from) . '>', [250]);
            $this->command($socket, 'RCPT TO:<' . $this->sanitizeHeader($recipient) . '>', [250, 251]);
            $this->command($socket, 'DATA', [354]);

            $headers = [
                'Date: ' . date('r'),
                'From: The Flying Dutchmen Studio <' . $this->sanitizeHeader($this->from) . '>',
                'To: ' . $this->sanitizeHeader($recipient),
                'Subject: =?UTF-8?B?' . base64_encode($this->sanitizeHeader($subject)) . '?=',
                'MIME-Version: 1.0',
                'Content-Type: text/plain; charset=UTF-8',
                'Content-Transfer-Encoding: 8bit',
            ];
            if ($replyTo !== null && trim($replyTo) !== '') {
                $headers[] = 'Reply-To: ' . $this->sanitizeHeader($replyTo);
            }

            $normalizedBody = str_replace(["\r\n", "\r"], "\n", $body);
            $normalizedBody = str_replace("\n", "\r\n", $normalizedBody);
            $normalizedBody = preg_replace('/^\./m', '..', $normalizedBody) ?? $normalizedBody;

            $payload = implode("\r\n", $headers) . "\r\n\r\n" . $normalizedBody . "\r\n.\r\n";
            fwrite($socket, $payload);
            $this->expect($socket, [250]);

            $this->command($socket, 'QUIT', [221]);
        } finally {
            fclose($socket);
        }
    }

    /**
     * @param resource $socket
     * @param int[] $expectedCodes
     */
    private function command($socket, string $cmd, array $expectedCodes): string
    {
        fwrite($socket, $cmd . "\r\n");
        return $this->expect($socket, $expectedCodes);
    }

    /**
     * @param resource $socket
     * @param int[] $expectedCodes
     */
    private function expect($socket, array $expectedCodes): string
    {
        $response = '';
        while (($line = fgets($socket, 1024)) !== false) {
            $response .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }

        $code = (int)substr($response, 0, 3);
        if (!in_array($code, $expectedCodes, true)) {
            throw new \RuntimeException('SMTP unexpected response: ' . trim($response));
        }

        return $response;
    }

    private function sanitizeHeader(string $value): string
    {
        return trim(str_replace(["\r", "\n"], '', $value));
    }

    /**
     * @return array{user:string,pass:string}
     */
    private static function loadHomeEnvCredentials(): array
    {
        $result = ['user' => '', 'pass' => ''];
        $envPath = dirname(__DIR__, 4) . DIRECTORY_SEPARATOR . 'home' . DIRECTORY_SEPARATOR . '.env';
        if (!is_file($envPath) || !is_readable($envPath)) {
            return $result;
        }

        $lines = @file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) {
            return $result;
        }

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            if (str_starts_with($trimmed, 'EMAIL_USER=')) {
                $result['user'] = trim(substr($trimmed, strlen('EMAIL_USER=')), " \t\"'");
            } elseif (str_starts_with($trimmed, 'EMAIL_PASSWORD=')) {
                $result['pass'] = trim(substr($trimmed, strlen('EMAIL_PASSWORD=')), " \t\"'");
            }
        }

        return $result;
    }
}
