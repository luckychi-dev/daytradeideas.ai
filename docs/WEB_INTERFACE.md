# Web interface

The subscriber web interface lives in `interfaces/web`. It is a mobile-first
React application backed by a small Fastify server that keeps the shared
interface service token off the browser.

## Local run

The backend must be available first:

```sh
docker compose up -d postgres backend
pnpm web:dev
```

Open `http://localhost:5173`. The API bridge listens on port `3002`; Vite
proxies same-origin `/api` requests to it.

## Authentication

1. The server creates an opaque browser session.
2. The browser receives a signed `HttpOnly`, `SameSite=Lax` cookie.
3. The cookie is signed with `INTERFACE_SERVICE_TOKEN`.
4. The backend identity is derived from a hash of the opaque token, so the
   browser never sends a subscriber ID.
5. Email and OTP requests reuse the existing WordPress membership flow.
6. Each browser gets its own session after OTP succeeds. The same subscription
   can be active in multiple browsers at the same time, and each browser keeps
   its own conversation history.

OTP verifies ownership of any registered WordPress email, including accounts
without an active membership. In that case the browser is marked inactive and
the chat immediately returns the available plans. Clicking the AI avatar opens
the account menu; logout unlinks the identity and rotates the browser session.

Local development uses same-origin Vite `/api` proxying. The NameHero-hosted
production client calls `https://api.ai.daytradeideas.co.uk/api/*` directly with
credentials and an exact CORS allowlist. Production builds default to that API
origin; `VITE_API_BASE_URL` can override it. The browser never receives
`INTERFACE_SERVICE_TOKEN`, `ADMIN_API_TOKEN`, model keys, or WordPress secrets.

## Configuration

```env
WEB_PORT=3002
WEB_PUBLIC_URL=http://localhost:5173
BACKEND_URL=http://localhost:3000
TELEGRAM_BOT_URL=https://t.me/jasonsenaibot
INTERFACE_SERVICE_TOKEN=<generated-secret>
XAI_VISION_MODEL=grok-4.7
```

Set `WEB_PUBLIC_URL` to the real HTTPS origin before production deployment so
the session cookie receives the `Secure` flag.

## Current scope

- Explicit sign-in screen followed directly by the responsive chat workspace
- Single desktop/mobile header with an avatar-only mobile identity
- Verified subscriber chat with provenance retained server-side for audit
- Subscription-required screen with the live WooCommerce purchase link
- Server-side request IDs and backend rate/cost controls
- Concurrent knowledge, memory and deterministic trade-safety preparation
- “Use in Telegram” for visitors and inactive members; hidden for active subscribers
- Chart-image questions for active subscribers
- Drag-and-drop PNG/JPEG chart input alongside the image picker
- ChatGPT-style conversation history with tenant-scoped thread switching
- Opt-in cross-conversation memory with review, correction and deletion controls
- Recorded voice notes with optional Jason voice replies for active subscribers
- Installable Android PWA with offline application-shell caching
- Docker packaging for the production build

## Images, voice notes and calls

An uploaded or dropped PNG/JPEG is resized in the browser before transmission.
The backend uses Grok vision only to extract visible, untrusted chart evidence.
The normal Jason model then answers using that evidence, approved knowledge and
the selected conversation. Raw images are not persisted; the extracted visual
evidence is stored as the model-facing content of that message so later turns
can refer back to it without exposing the raw upload.

Voice notes use xAI speech-to-text and the same Jason conversation path. When
Chatterbox output is enabled, the assistant message includes a replayable audio
control for Jason's grounded answer. No audio is persisted. Browser microphone
access requires HTTPS in production or `localhost` during development.

Stopping a recording keeps a playable draft in the composer. It is transmitted
only when the subscriber clicks Send. The resulting user message retains that
recording as a replayable audio control alongside its transcript.

Active subscribers can use **Call Jason** for a turn-based conversation using
Jason's Chatterbox voice. Recording stops after a pause or **Send question**;
listening resumes after playback. **Speak now** interrupts a reply, and **End
call** stops capture and playback. A blocked autoplay attempt exposes **Play
reply**. Speech-service failures retain the answer in chat. Calls share the
voice-note authentication and quotas; full-duplex streaming remains future work.

## Subscription gate

Unverified visitors see the sign-in screen. Once an email is verified, an
account without an active AI Mentor membership sees a subscription-required
screen with the current product name, price and WooCommerce purchase link. The
web chat remains unavailable until that membership is active.

## PWA

The web app includes a manifest, 192/512px icons, an Android maskable icon,
Apple touch icon and service worker. On Android Chrome it can be installed to
the home screen and run in standalone mode. Production installation requires
HTTPS; `localhost` is accepted for local testing.

## Conversation context

Web subscribers can keep multiple separate conversations. The history sidebar
lists recent threads, opens an existing transcript, and starts a new thread.
Telegram remains a single rolling conversation per subscriber and interface.

Every reply includes the selected conversation ID. The backend authenticates the
subscriber, verifies that the conversation belongs to that subscriber and the
same interface, and only then loads the recent turns. A browser-supplied
subscriber ID is never trusted. Each reply loads the most recent
`CONVERSATION_HISTORY_LIMIT` messages, currently 20, from that thread.

## Memory

Cross-conversation memory is opt-in and disabled per subscriber by default. The
memory panel lets a subscriber enable or disable it, inspect saved items, add a
fact, correct it, forget one item, or delete all memories. Enabling memory does
not upload every conversation; only subscriber-confirmed items are available to
the mentor across threads.

The runtime setting `memory_enabled` remains a deployment-level availability
switch. When it is off, the web panel reports that memory is not available and
the backend rejects every enable or write attempt. When it is on, individual
subscribers still control their own opt-in and can turn it off or delete their
data at any time.
