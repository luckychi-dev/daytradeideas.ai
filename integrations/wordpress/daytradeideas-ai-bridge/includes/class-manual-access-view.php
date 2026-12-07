<?php

namespace DTIAI\Bridge;

if (!defined('ABSPATH')) {
    exit;
}

final class Manual_Access_View
{
    public static function is_active(array $row): bool
    {
        if (($row['status'] ?? '') !== 'active') {
            return false;
        }
        $expiry = $row['expires_on'] ?? null;
        return empty($expiry) || (string) $expiry >= current_time('Y-m-d');
    }

    public static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'email' => (string) $row['email'],
            'status' => (string) $row['status'],
            'active' => self::is_active($row),
            'expiresOn' => $row['expires_on'] ?: null,
            'note' => (string) $row['note'],
            'createdAt' => (string) $row['created_at'],
            'updatedAt' => (string) $row['updated_at'],
        ];
    }

    public static function normalize_expiry(mixed $value): string|null|false
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value)) {
            return false;
        }
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value, wp_timezone());
        return $date && $date->format('Y-m-d') === $value ? $value : false;
    }

    public static function end_timestamp(?string $date): ?int
    {
        if (!$date) {
            return null;
        }
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $date, wp_timezone());
        return $parsed ? $parsed->setTime(23, 59, 59)->getTimestamp() : null;
    }
}
