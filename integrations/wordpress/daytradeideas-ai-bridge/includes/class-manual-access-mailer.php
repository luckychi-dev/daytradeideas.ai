<?php

namespace DTIAI\Bridge;

if (!defined('ABSPATH')) {
    exit;
}

final class Manual_Access_Mailer
{
    public static function send(string $email, ?string $expiresOn = null): bool
    {
        $expiry = $expiresOn
            ? "\nYour access is active until {$expiresOn}.\n"
            : '';
        $message = <<<TEXT
Hello,

Your Day Trade Ideas AI Mentor access has been granted for this email address:
{$email}
{$expiry}
How to access the AI Mentor

Web: https://ai.daytradeideas.co.uk
1. Open the link.
2. Select "Verify subscription".
3. Enter this email address and the 6-digit code we send you.

Telegram: https://t.me/jasonsenaibot
1. Open the bot and send /start.
2. Tap "Link my account".
3. Enter this email address and the 6-digit code we send you.

Use the same email address shown above. If you need help, reply to this email.

Day Trade Ideas
TEXT;
        return wp_mail(
            $email,
            'Your Day Trade Ideas AI Mentor access',
            $message,
            ['Content-Type: text/plain; charset=UTF-8']
        );
    }
}
