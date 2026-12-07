# Browser voice-call testing

## Implemented

- Active subscribers can open **Call Jason** from the header.
- Questions use the existing authenticated voice-chat route and grounded mentor.
- Replies play the generated Jason audio; browser speech synthesis is not used.
- Input and replies remain replayable in the conversation without duplicate
  autoplay during a call.
- Pauses submit questions automatically; **Send question** submits manually.
- **Speak now** stops a playing reply and opens the next recording.
- **End call** closes the microphone, releases playback, and aborts the browser
  request. An already-running server operation can still complete and count
  toward usage; provider-side cancellation is not implemented.
- Microphone denial, silent input, exhausted quotas, missing audio, and playback
  failures stop the loop with a recoverable message.
- **Play reply** handles blocked autoplay without a second billable request.
- Draft voice notes and pending chat requests disable the call entry point.
- Revoked subscriber access closes the call and opens subscription verification.

## Verified on 2026-11-16

- `pnpm check`: file-size and strict type checks passed; 260 tests passed,
  3 database acceptance tests skipped.
- Web production build passed.
- Six isolated Chromium browser checks with a synthetic microphone passed:
  desktop and mobile capture/playback/interruption/hangup, autoplay recovery,
  hangup during a request, visitor access gating, and revoked-access handling.
- The initial short smoke test generated valid audio, but did not expose the
  longer-reply failure reported during subscriber testing.
- Published the web interface to `https://ai.daytradeideas.co.uk`; the served
  HTML, JavaScript, CSS, and service worker match the production build.
- Fixed the NameHero content security policy to allow `data:` and `blob:` audio.
  Both generated replies and local recording replays need these media sources.
- Repeated all six browser checks against the hosted interface with synthetic
  microphone input and mocked API replies; all passed. Production API readiness
  passed, and an anonymous voice request correctly returned HTTP 403.
- Preserved the previous site in the hosting account at
  `/home8/httpdayt/backups/ai-before-voice-20261116.zip`. The managed API host
  also holds a source backup at
  `/opt/daytrade-ai/backups/voice-source-before-20261116.tar.gz`.

## Repair after subscriber testing

- Telegram now persists and acknowledges updates before the slow mentor/speech
  work. Seven queue tests cover retries, restart recovery, per-chat ordering,
  failure handling, authentication and removal of completed message payloads.
  Production pending updates fell to zero after deployment.
- The CPU renderer now uses inference mode and a worker thread. Three runtime
  guard tests pass on the actual speech host. A concurrent login returned HTTP
  303 in 536 ms, and an overlapping generation was rejected in 1.1 seconds.
- A real 43-word Jason reply generated valid Ogg audio in 28.8 seconds with
  450-character chunks. xAI correctly transcribed the result in 4.3 seconds.
- Spoken mentor answers target 40 words while preserving the full approved
  knowledge and deterministic assessment. A regression test verifies both.
- Runtime patch and rollback instructions are in `deploy/voice/README.md`.
- A real spoken risk-management question completed through production
  transcription, approved retrieval, the mentor and Jason synthesis in 55.8
  seconds with the initial 65-word target. All spoken safeguards, including
  1.5:1 and 1R, survived an independent transcription of the returned audio.
- All six hosted browser checks passed again using that real Ogg reply. Desktop
  and mobile checks waited for actual audio playback to start.
- With the final 40-word target, the risk-management answer used 53 words and
  completed in 45.1 seconds. A fresh spoken "can you respond by voice?" question
  produced a 24-word Jason reply in 18.2 seconds. These controlled checks used
  real providers and approved production retrieval without writing subscriber
  conversation history or sending messages to a subscriber.
- Two identical signed production webhook probes returned HTTP 200 in 322 ms
  and 47 ms, with one receipt and no pending jobs. The probes contained only an
  update ID and triggered no outbound Telegram message.
- Telegram displays its voice preparation status while synthesis runs. The
  status refresh stops after delivery or failure; it adds no repeated messages.
- Speech-host memory remained around 5.5 GB after the real synthesis checks,
  rather than growing to the initial stalled process's roughly 13 GB.
- A second transcription misheard compact `1R` notation as a time unit. The
  speech adapter now expands R multiples to "risk unit(s)" without changing
  their numeric values. The displayed mentor answer keeps its original notation.
  The deployed fix generated a threshold check in 7.4 seconds; independent
  transcription correctly returned "one risk unit" and no time unit.

The CPU host still takes tens of seconds for a complete spoken answer. The
repairs restore successful turn-based delivery, but natural live-call latency
has not been achieved. Faster rendering or streaming remains necessary.

## User acceptance

Open the hosted app, verify an active subscription, refresh, and choose
**Call Jason**. Allow microphone access, ask a short question, and pause or
choose **Send question**. Check the voice, transcript, replay, **Speak now**,
and **End call** on the intended phone and browser.

Real microphone quality, real-device playback, and user acceptance remain
pending. The current call takes turns and waits for speech generation.
Streaming, background calls, and concurrent-load acceptance remain future work.
