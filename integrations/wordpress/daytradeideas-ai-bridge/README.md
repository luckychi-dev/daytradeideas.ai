# Day Trade Ideas AI WordPress bridge

This plugin exposes these endpoints under `/wp-json/dtiai/v1/`:

- `GET /health`
- `POST /request-code`
- `POST /verify-code`
- `POST /membership-status`
- `POST /plans`

The code endpoints require HMAC headers generated from the shared bridge secret:

- `X-DTIAI-Timestamp`
- `X-DTIAI-Nonce`
- `X-DTIAI-Signature`

The signature covers:

```text
timestamp + "\n" + nonce + "\n" + raw-json-body
```

`request-code` issues a six-digit email code when the email belongs to a
WordPress user or has an active manual access record. An active membership is
not required to verify ownership of the email. The code expires after ten
minutes, and unknown emails still receive a generic response.

`verify-code` returns the WordPress user ID, normalized email, and current active
AI Mentor membership metadata only after the OTP succeeds. Manual access appears
as a synthetic membership with `plan_id = 0`. An empty membership list means the
email is verified but the account has no active AI Mentor subscription or
manual access.

`plans` returns the published AI Mentor WooCommerce subscription product, its
current price, billing cadence and purchase URL. Results are cached in
WordPress for five minutes.

## Manual email access

The **Jason AI → Email access** dashboard tab manages access exceptions stored
in `{prefix}dtiai_manual_access`. Active records are merged into membership
verification with `plan_id = 0`, so an email can access the AI without a
WooCommerce membership. If the email has no WordPress account, a subscriber
account is created on the first verification-code request.

Creating an access record, or editing one with **Email instructions** checked,
sends the web and Telegram access instructions. Revoking or deleting a record
posts a signed membership event to the backend.

Membership status changes are posted to:

```text
/v1/integrations/wordpress/membership
```

No subscriber password or WooCommerce credential is exposed.

## Install

Copy the plugin directory into `wp-content/plugins/`, then run:

```sh
wp plugin activate daytradeideas-ai-bridge
```

Open **Settings → Day Trade Ideas AI** and set:

- Backend URL: the public HTTPS base URL of the `backend/` service
- Shared secret: the same value as `WORDPRESS_BRIDGE_SECRET` in the backend
  environment
- Admin API token: the same value as `ADMIN_API_TOKEN` in the backend

The secret must contain at least 32 characters. The bridge stores its
configuration in WordPress options; constants named `DTIAI_BACKEND_URL` and
`DTIAI_BRIDGE_SECRET` override the options. `DTIAI_ADMIN_API_TOKEN` overrides
the admin token option. Access is matched to the product with slug `ai-mentor`;
set `DTIAI_AI_MENTOR_PRODUCT_ID` to override the resolved product ID.

## Management dashboard

The top-level **Jason AI** admin menu provides:

- Overview and usage analysis
- Current xAI prepaid credit balance
- Upload, edit and delete knowledge documents without changing code
- Subscriber suspension, reactivation, unlinking and deletion
- Manual email access with add, edit, revoke and delete controls
- Knowledge review and approval
- Feedback review
- Runtime configuration
- Subscription reconciliation, retention and activity/audit views

The browser calls a WordPress REST proxy protected by `manage_options` and a
WordPress REST nonce. The backend admin token stays server-side.

## Email behavior

Codes are sent with `wp_mail`. ZeptoMail is not technically required for
WordPress to send mail, but configuring authenticated SMTP improves delivery.
The existing WP Mail Logging plugin will log the message unless explicitly
filtered, so limit administrator access and retention.
