<?php

namespace DTIAI\Bridge;

if (!defined('ABSPATH')) {
    exit;
}

final class Events
{
    public function __construct()
    {
        add_action('wc_memberships_user_membership_status_changed', [$this, 'membership_changed'], 20, 3);
    }

    public function membership_changed($membership, $old_status, $new_status): void
    {
        self::notify_user((int) $membership->get_user_id(), 'membership_status_changed', [
            'membership_id' => (int) $membership->get_id(),
            'plan_id' => (int) $membership->get_plan_id(),
            'old_status' => (string) $old_status,
            'new_status' => (string) $new_status,
        ]);
    }

    public static function notify_user_for_email(string $email, string $event_type): void
    {
        $user = get_user_by('email', strtolower(trim($email)));
        if ($user) {
            self::notify_user((int) $user->ID, $event_type);
        }
    }

    public static function notify_user(int $user_id, string $event_type, array $extra = []): void
    {
        if ($user_id < 1) {
            return;
        }
        $backend_url = Settings::backend_url();
        if ($backend_url === '' || strlen(Settings::secret()) < 32) {
            return;
        }
        $active_memberships = Membership_Access::records($user_id);
        $body = wp_json_encode(array_merge([
            'event_id' => wp_generate_uuid4(),
            'event_type' => $event_type,
            'wordpress_user_id' => $user_id,
            'active' => !empty($active_memberships),
            'active_memberships' => $active_memberships,
            'occurred_at' => gmdate('c'),
        ], $extra));
        if (!is_string($body)) {
            return;
        }
        wp_remote_post(
            untrailingslashit($backend_url) . '/v1/integrations/wordpress/membership',
            [
                'timeout' => 5,
                'blocking' => false,
                'headers' => Request_Auth::signed_headers($body),
                'body' => $body,
            ]
        );
    }
}
