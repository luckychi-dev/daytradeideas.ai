# Voice input

## Current scope

Telegram voice notes are accepted through Telegram's **Send Voice** button. The
web interface accepts browser recordings next to the send control. Both adapters
enforce a six-minute and 6 MB limit and upload audio through the authenticated
service API.

The backend transcribes the recording with xAI
`grok-voice-transcribe-2.0`, stores only the resulting transcript in
conversation history, and sends that transcript through the same mentor
pipeline as typed text. When Chatterbox output is enabled, Telegram returns the
answer as a Jason Sen voice note and the web shows the transcript beside an
audio player. If voice output is unavailable, the transcript and answer fall
back to text.

Telegram subscribers can also ask for spoken delivery in a normal text message,
for example "send me a voice message" or "reply by voice." Ordinary trading
questions remain text unless the subscriber explicitly requests audio.

Audio files are not persisted by the application.

Spoken answers target `VOICE_ANSWER_MAX_WORDS` (40 by default). This affects
presentation only: approved knowledge, deterministic assessment, missing-input
questions and mandatory safeguards are preserved. Answers are never cut off to
enforce the target. Text questions keep their usual answer format.

Telegram acknowledges an authenticated webhook after saving its delivery to a
private journal, before transcription or speech finishes. Repeated update IDs
are ignored. Pending message payloads are removed when processing finishes;
completed ID/time receipts are retained for 48 hours. Mount
`TELEGRAM_DELIVERY_DIRECTORY` on persistent storage. A process crash between
sending a message and saving its completion can still cause a replay.

Live xAI transcription has been verified through the web adapter with generated
English trading audio. The provider accepts Telegram Ogg/Opus recordings and
browser WebM, MP4 and WAV containers. The production Telegram webhook is
registered; a fresh real-recording delivery check remains part of subscriber
acceptance.

## Configuration

```env
VOICE_TRANSCRIPTION_PROVIDER=xai
XAI_API_KEY=
XAI_BASE_URL=https://api.x.ai/v1
XAI_TRANSCRIBE_MODEL=grok-voice-transcribe-2.0

# Optional fallback provider
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_TRANSCRIBE_MODEL=gpt-4o-mini-transcribe
```

If the selected provider's API key is absent, text chat continues to work and
voice notes return a configuration message.

Silent audio is reported as "no speech detected" instead of being allowed to
become an empty transcript or empty assistant message.

At the time this comparison was made:

- xAI Grok speech-to-text: `$0.10/hour`
- OpenAI `gpt-4o-mini-transcribe`: `$0.003/minute`
- ElevenLabs Scribe v2: `$0.22/hour`

xAI is the cheapest for the current Telegram voice-note workload.

## Voice output

Jason replies use the private Chatterbox Studio clone `Jason Sen 01` through a
`SpeechProvider` adapter. See `docs/VOICE_OUTPUT.md` for authentication,
provider limits, and deployment configuration.

## Browser calls

Active subscribers can choose **Call Jason** in the web header. The call records
one question at a time, then plays the Chatterbox Jason reply and listens again.
Pause after a question or choose **Send question**. Choose **Speak now** to stop
playback and ask another question. **End call** releases the microphone, stops
playback, and cancels the browser's pending request.

If autoplay is blocked, **Play reply** resumes the existing audio without a new
mentor request. If synthesis fails, the answer remains available as text in chat.
Calls use the existing authenticated voice-note service and usage limits. They
are turn-based; streaming and simultaneous listening/speaking are not enabled.

## Next limits

- Run the Telegram `.oga` delivery path end to end after public webhook deployment.
- Evaluate transcription quality on real subscriber recordings and Day Trade
  Ideas terminology.
- Evaluate Chatterbox latency and concurrency before enabling full-duplex calls.
- Complete real-device microphone and Jason voice-quality acceptance. Automated
  desktop/mobile browser checks and call lifecycle tests pass; see
  `docs/VOICE_CALL_TESTING.md`.

Per-subscriber daily voice limits, duration-based cost accounting, and the usage
ledger are implemented.
