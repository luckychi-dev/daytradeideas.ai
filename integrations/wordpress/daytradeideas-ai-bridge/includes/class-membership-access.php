<?php

namespace DTIAI\Bridge;

if (!defined('ABSPATH')) {
    exit;
}

final class Membership_Access
{
    public const PRODUCT_SLUG = 'ai-mentor';
    private static ?int $productId = null;

    public static function product_id(): int
    {
        if (defined('DTIAI_AI_MENTOR_PRODUCT_ID')) {
            return absint(constant('DTIAI_AI_MENTOR_PRODUCT_ID'));
        }
        if (self::$productId !== null) {
            return self::$productId;
        }
        if (!function_exists('wc_get_products')) {
            return self::$productId = 0;
        }
        $ids = wc_get_products([
            'status' => 'publish',
            'limit' => 1,
            'slug' => self::PRODUCT_SLUG,
            'return' => 'ids',
        ]);
        return self::$productId = isset($ids[0]) ? (int) $ids[0] : 0;
    }

    public static function for_user(int $user_id): array
    {
        if (!function_exists('wc_memberships_get_user_active_memberships')) {
            return [];
        }
        $product_id = self::product_id();
        if ($product_id < 1) {
            return [];
        }
        $memberships = wc_memberships_get_user_active_memberships($user_id);
        return array_values(array_filter(
            is_array($memberships) ? $memberships : [],
            static function ($membership) use ($product_id): bool {
                if (!is_object($membership)) {
                    return false;
                }
                if (method_exists($membership, 'get_product_id')
                    && (int) $membership->get_product_id() === $product_id) {
                    return true;
                }
                if (!function_exists('wc_memberships_get_membership_plan')) {
                    return false;
                }
                $plan = wc_memberships_get_membership_plan((int) $membership->get_plan_id());
                if (!$plan || !method_exists($plan, 'get_product_ids')) {
                    return false;
                }
                $plan_product_ids = array_map('intval', (array) $plan->get_product_ids());
                return in_array($product_id, $plan_product_ids, true);
            },
        ));
    }

    public static function records(int $user_id): array
    {
        $memberships = array_map(static function ($membership): array {
            return [
                'id' => (int) $membership->get_id(),
                'plan_id' => (int) $membership->get_plan_id(),
                'status' => 'wcm-active',
                'end_date' => $membership->get_end_date('timestamp') ?: null,
            ];
        }, self::for_user($user_id));
        return array_merge($memberships, Manual_Access::active_records_for_user($user_id));
    }
}
