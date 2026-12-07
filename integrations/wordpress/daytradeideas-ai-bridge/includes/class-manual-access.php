<?php

namespace DTIAI\Bridge;

if (!defined('ABSPATH')) {
    exit;
}

final class Manual_Access
{
    private const DB_VERSION = '1.0';

    public static function maybe_install(): void
    {
        global $wpdb;
        $table = self::table();
        $exists = $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($table)));
        if (get_option('dtiai_manual_access_db_version') === self::DB_VERSION && $exists === $table) {
            return;
        }
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $charset = $wpdb->get_charset_collate();
        dbDelta("CREATE TABLE {$table} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            email varchar(191) NOT NULL,
            status varchar(20) NOT NULL DEFAULT 'active',
            expires_on date DEFAULT NULL,
            note varchar(255) NOT NULL DEFAULT '',
            created_by bigint(20) unsigned NOT NULL DEFAULT 0,
            created_at datetime NOT NULL,
            updated_at datetime NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY email (email),
            KEY status_expires (status,expires_on)
        ) {$charset};");
        update_option('dtiai_manual_access_db_version', self::DB_VERSION);
    }

    public static function table(): string
    {
        global $wpdb;
        return $wpdb->prefix . 'dtiai_manual_access';
    }

    public static function list(string $search = ''): array
    {
        global $wpdb;
        $sql = 'SELECT * FROM ' . self::table();
        if ($search !== '') {
            $like = '%' . $wpdb->esc_like($search) . '%';
            $sql .= $wpdb->prepare(' WHERE email LIKE %s OR note LIKE %s', $like, $like);
        }
        return $wpdb->get_results($sql . ' ORDER BY created_at DESC LIMIT 500', ARRAY_A) ?: [];
    }

    public static function find(int $id): ?array
    {
        global $wpdb;
        $row = $wpdb->get_row(
            $wpdb->prepare('SELECT * FROM ' . self::table() . ' WHERE id = %d', $id),
            ARRAY_A
        );
        return is_array($row) ? $row : null;
    }

    public static function find_by_email(string $email): ?array
    {
        global $wpdb;
        $row = $wpdb->get_row(
            $wpdb->prepare('SELECT * FROM ' . self::table() . ' WHERE email = %s', strtolower($email)),
            ARRAY_A
        );
        return is_array($row) ? $row : null;
    }

    public static function active_by_email(string $email): ?array
    {
        global $wpdb;
        $row = $wpdb->get_row(
            $wpdb->prepare(
                'SELECT * FROM ' . self::table() .
                " WHERE email = %s AND status = 'active' AND (expires_on IS NULL OR expires_on >= %s)",
                strtolower($email),
                current_time('Y-m-d')
            ),
            ARRAY_A
        );
        return is_array($row) ? $row : null;
    }

    public static function has_active_email(string $email): bool
    {
        return self::active_by_email($email) !== null;
    }

    public static function active_records_for_user(int $user_id): array
    {
        $user = get_userdata($user_id);
        if (!$user || !is_email($user->user_email)) {
            return [];
        }
        $row = self::active_by_email((string) $user->user_email);
        if (!$row) {
            return [];
        }
        return [[
            'id' => -1 * (int) $row['id'],
            'plan_id' => 0,
            'status' => 'wcm-active',
            'end_date' => Manual_Access_View::end_timestamp($row['expires_on'] ?? null),
        ]];
    }

    public static function save(array $data, int $id = 0): array|\WP_Error
    {
        global $wpdb;
        $existing = $id > 0 ? self::find($id) : null;
        if ($id > 0 && !$existing) {
            return new \WP_Error('not_found', 'Access record not found.');
        }
        $email = strtolower(trim(sanitize_email((string) ($data['email'] ?? ($existing['email'] ?? '')))));
        if (!is_email($email)) {
            return new \WP_Error('invalid_email', 'Enter a valid email address.');
        }
        if (strlen($email) > 100) {
            return new \WP_Error('invalid_email', 'This email address is too long.');
        }
        $status = (string) ($data['status'] ?? ($existing['status'] ?? 'active'));
        if (!in_array($status, ['active', 'revoked'], true)) {
            return new \WP_Error('invalid_status', 'Choose active or revoked.');
        }
        $expiry = array_key_exists('expires_on', $data)
            ? Manual_Access_View::normalize_expiry($data['expires_on'])
            : ($existing['expires_on'] ?? null);
        if ($expiry === false) {
            return new \WP_Error('invalid_expiry', 'Use a valid expiry date.');
        }
        $note = array_key_exists('note', $data)
            ? (string) $data['note']
            : (string) ($existing['note'] ?? '');
        $note = mb_substr(sanitize_text_field($note), 0, 255);
        $duplicate = self::find_by_email($email);
        if ($duplicate && (int) $duplicate['id'] !== $id) {
            return new \WP_Error('duplicate_email', 'This email already has an access record.');
        }
        $now = current_time('mysql');
        $expiryValue = (string) ($expiry ?? '');
        if ($existing) {
            $updated = $wpdb->query($wpdb->prepare(
                'UPDATE ' . self::table() .
                " SET email = %s, status = %s, expires_on = NULLIF(%s, ''), note = %s, updated_at = %s WHERE id = %d",
                $email,
                $status,
                $expiryValue,
                $note,
                $now,
                $id
            ));
            return $updated === false
                ? new \WP_Error('db_error', 'Could not update access.')
                : (self::find($id) ?: new \WP_Error('db_error', 'Could not load access.'));
        }
        $inserted = $wpdb->query($wpdb->prepare(
            'INSERT INTO ' . self::table() .
            " (email, status, expires_on, note, created_by, created_at, updated_at)
              VALUES (%s, %s, NULLIF(%s, ''), %s, %d, %s, %s)",
            $email,
            $status,
            $expiryValue,
            $note,
            get_current_user_id(),
            $now,
            $now
        ));
        if ($inserted === false) {
            return new \WP_Error('db_error', 'Could not create access.');
        }
        return self::find((int) $wpdb->insert_id) ?: new \WP_Error('db_error', 'Could not load access.');
    }

    public static function delete(int $id): bool
    {
        global $wpdb;
        return $wpdb->delete(self::table(), ['id' => $id], ['%d']) !== false;
    }
}
