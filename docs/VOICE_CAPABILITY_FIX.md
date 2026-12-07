# Voice capability contradiction

Subscriber testing on 2026-11-16 confirmed that a delivered voice note still
claimed the mentor could only reply in text. Existing conversation history
contained repeated obsolete refusals. A controlled check with the production
model and approved retrieval reproduced the contradiction on a mixed request
for voice and help defining an incomplete EURUSD setup.

The shared mentor now takes voice availability from typed deployment
configuration. A current capability message overrides obsolete assistant
self-descriptions. The model sees corrected copies of those history clauses;
stored conversations are not edited or deleted.

When voice is enabled, a narrow output correction replaces standalone false
voice refusals before persistence, audit, captions and speech generation.
It preserves the rest of the answer, including trading constraints and
missing-input questions. Qualified limitations and quotations remain intact.
Actual transcription, synthesis and delivery errors stay the adapter's concern.
Disabled voice deployments retain their text-only limitation.

The previous Telegram-only correction was removed because it replaced the
whole answer and did not cover voice input or browser calls. All mentor
interfaces now receive the corrected shared-service answer.

Validation:

- `pnpm check`: 260 tests passed; 3 database acceptance tests skipped.
- File-size and strict TypeScript checks passed.
- Regression tests cover the reported wording, old history, Telegram and web
  spoken replies, disabled voice, user-message preservation, unchanged trading
  constraints, and qualified operational limitations.
- Prompt audit versions include `voice-capability-1` when the current capability
  is supplied, while the approved knowledge version stays unchanged.
- Deployed the backend and Telegram changes. All three controlled live-model
  checks with repeated obsolete refusal history acknowledged voice support.
  The incomplete EURUSD setup still prompted for the missing entry price.
- Generated an actual Jason voice note from the corrected answer. Independent
  transcription returned "Yes, voice replies are working" followed by the
  setup question, with no text-only claim. Subscriber acceptance of this
  wording correction remains pending.

Production source backup:
`/opt/daytrade-ai/backups/voice-capability-before-20261116.tar.gz`.
