<?php

namespace DTIAI\Bridge;

use WP_REST_Request;
use WP_REST_Response;
use WP_REST_Server;

if (!defined('ABSPATH')) {
    exit;
}

final class Access_Controller
{
    public function __construct()
    {
        add_action('rest_api_init', [$this, 'register_routes']);
    }

    public function register_routes(): void
    {
        register_rest_route('dtiai/v1', '/admin/access', [
            [
                'methods' => WP_REST_Server::READABLE,
                'permission_callback' => [$this, 'can_manage'],
                'callback' => [$this, 'list_access'],
            ],
            [
                'methods' => WP_REST_Server::CREATABLE,
                'permission_callback' => [$this, 'can_manage'],
                'callback' => [$this, 'create_access'],
            ],
        ]);
        register_rest_route('dtiai/v1', '/admin/access/(?P<id>\d+)', [
            [
                'methods' => 'PATCH',
                'permission_callback' => [$this, 'can_manage'],
                'callback' => [$this, 'update_access'],
            ],
            [
                'methods' => WP_REST_Server::DELETABLE,
                'permission_callback' => [$this, 'can_manage'],
                'callback' => [$this, 'delete_access'],
            ],
        ]);
    }

    public function can_manage(): bool
    {
        return current_user_can('manage_options');
    }

    public function list_access(WP_REST_Request $request): WP_REST_Response
    {
        $search = sanitize_text_field((string) $request->get_param('search'));
        return new WP_REST_Response([
            'data' => array_map(
                [Manual_Access_View::class, 'present'],
                Manual_Access::list($search)
            ),
        ]);
    }

    public function create_access(WP_REST_Request $request): WP_REST_Response
    {
        $params = $this->params($request);
        $result = Manual_Access::save($params);
        if ($result instanceof \WP_Error) {
            return $this->error($result);
        }
        Events::notify_user_for_email($result['email'], 'manual_access_granted');
        $this->sync_backend_email($result['email']);
        $sent = $this->send_email($result, !empty($params['notify']));
        return new WP_REST_Response([
            'item' => Manual_Access_View::present($result),
            'emailSent' => $sent,
        ], 201);
    }

    public function update_access(WP_REST_Request $request): WP_REST_Response
    {
        $id = (int) $request->get_param('id');
        $before = Manual_Access::find($id);
        if (!$before) {
            return new WP_REST_Response(['message' => 'Access record not found.'], 404);
        }
        $params = $this->params($request);
        $result = Manual_Access::save($params, $id);
        if ($result instanceof \WP_Error) {
            return $this->error($result);
        }
        if (strtolower((string) $before['email']) !== strtolower((string) $result['email'])) {
            Events::notify_user_for_email((string) $before['email'], 'manual_access_revoked');
            $this->sync_backend_email((string) $before['email']);
        }
        Events::notify_user_for_email($result['email'], 'manual_access_changed');
        $this->sync_backend_email($result['email']);
        $sent = $this->send_email($result, !empty($params['notify']));
        return new WP_REST_Response([
            'item' => Manual_Access_View::present($result),
            'emailSent' => $sent,
        ]);
    }

    public function delete_access(WP_REST_Request $request): WP_REST_Response
    {
        $id = (int) $request->get_param('id');
        $row = Manual_Access::find($id);
        if (!$row) {
            return new WP_REST_Response(['message' => 'Access record not found.'], 404);
        }
        if (!Manual_Access::delete($id)) {
            return new WP_REST_Response(['message' => 'Could not delete access.'], 500);
        }
        Events::notify_user_for_email((string) $row['email'], 'manual_access_revoked');
        $this->sync_backend_email((string) $row['email']);
        return new WP_REST_Response(['deleted' => true]);
    }

    private function params(WP_REST_Request $request): array
    {
        $params = $request->get_json_params();
        return is_array($params) ? $params : [];
    }

    private function send_email(array $row, bool $notify): bool
    {
        if (!$notify || !Manual_Access_View::is_active($row)) {
            return false;
        }
        return Manual_Access_Mailer::send(
            (string) $row['email'],
            $row['expires_on'] ? (string) $row['expires_on'] : null
        );
    }

    private function sync_backend_email(string $email): void
    {
        $backend = untrailingslashit(Settings::backend_url());
        $token = Settings::admin_token();
        if ($backend === '' || strlen($token) < 32) {
            return;
        }
        $user = get_user_by('email', strtolower(trim($email)));
        if (!$user) {
            return;
        }
        $active = !empty(Membership_Access::records((int) $user->ID));
        $response = wp_remote_get(
            $backend . '/v1/admin/subscribers?search=' . rawurlencode($email) . '&limit=10',
            [
                'timeout' => 10,
                'headers' => [
                    'Accept' => 'application/json',
                    'X-Admin-Token' => $token,
                ],
            ]
        );
        if (is_wp_error($response) || (int) wp_remote_retrieve_response_code($response) !== 200) {
            return;
        }
        $data = json_decode((string) wp_remote_retrieve_body($response), true);
        $subscribers = is_array($data) && is_array($data['data'] ?? null) ? $data['data'] : [];
        foreach ($subscribers as $subscriber) {
            $subscriberEmail = strtolower((string) ($subscriber['verifiedEmail'] ?? ''));
            $id = (string) ($subscriber['id'] ?? '');
            if ($subscriberEmail !== strtolower($email) || $id === '') {
                continue;
            }
            wp_remote_request($backend . '/v1/admin/subscribers/' . rawurlencode($id) . '/status', [
                'method' => 'PATCH',
                'timeout' => 10,
                'headers' => [
                    'Accept' => 'application/json',
                    'Content-Type' => 'application/json',
                    'X-Admin-Token' => $token,
                ],
                'body' => wp_json_encode(['status' => $active ? 'active' : 'suspended']),
            ]);
        }
    }

    private function error(\WP_Error $error): WP_REST_Response
    {
        $status = in_array($error->get_error_code(), ['duplicate_email', 'not_found'], true) ? 409 : 400;
        return new WP_REST_Response(['message' => $error->get_error_message()], $status);
    }
}
