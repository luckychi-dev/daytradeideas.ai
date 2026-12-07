import { describe, expect, it, vi } from "vitest";
import { WebApiError } from "./api.js";
import type { ActiveRecorder, RecordedAudio } from "./media.js";
import { VoiceCallSession, type CallReply, type CallState } from "./voice-call.js";
import type { VoiceNote } from "./types.js";
import type { VoicePlayback } from "./voice-playback.js";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

const audio: RecordedAudio = {
  blob: new Blob(["recording"]), base64: "cmVjb3JkaW5n", mimeType: "audio/webm", durationSeconds: 3,
};
const voiceNote: VoiceNote = {
  audioBase64: "T2dnUw==", mimeType: "audio/ogg", model: "chatterbox-opus",
  voiceId: "Jason Sen 01", durationSeconds: 4,
};

type Turn = (audio: RecordedAudio, signal: AbortSignal) => Promise<CallReply>;

function setup(turn?: Turn) {
  const onTurn = vi.fn<Turn>(turn ?? (async () => ({ voiceNote })));
  const recorded = deferred<RecordedAudio | null>();
  const played = deferred<void>();
  const recorder: ActiveRecorder = {
    done: recorded.promise,
    stop: vi.fn(async () => { recorded.resolve(audio); return audio; }),
    cancel: vi.fn(() => recorded.resolve(null)),
  };
  const record = vi.fn(async () => recorder);
  const playback = { play: vi.fn<VoicePlayback["play"]>(() => played.promise), stop: vi.fn() };
  const onChange = vi.fn<(state: CallState, error: string) => void>();
  const session = new VoiceCallSession({ record, playback, onTurn, onChange });
  return { session, recorder, recorded, played, playback, record, onTurn, onChange };
}

describe("voice call lifecycle", () => {
  it("plays Jason's audio and waits for it to end before opening the microphone again", async () => {
    const f = setup();
    f.record.mockResolvedValueOnce(f.recorder)
      .mockResolvedValue({ ...f.recorder, done: new Promise(() => {}) });
    f.session.start();
    await vi.waitFor(() => expect(f.onChange).toHaveBeenLastCalledWith("listening", ""));
    f.session.finishQuestion();
    await vi.waitFor(() => expect(f.playback.play).toHaveBeenCalledOnce());
    expect(f.onTurn).toHaveBeenCalledWith(audio, expect.any(AbortSignal));
    expect(f.playback.play).toHaveBeenCalledWith(voiceNote, expect.any(AbortSignal));
    expect(f.record).toHaveBeenCalledOnce();
    f.played.resolve();
    await vi.waitFor(() => expect(f.record).toHaveBeenCalledTimes(2));
    f.session.stop();
  });

  it("stops recording without transmitting audio when the call ends", async () => {
    const f = setup();
    f.session.start();
    await vi.waitFor(() => expect(f.onChange).toHaveBeenLastCalledWith("listening", ""));
    f.session.stop();
    expect(f.recorder.cancel).toHaveBeenCalledOnce();
    await Promise.resolve();
    expect(f.onTurn).not.toHaveBeenCalled();
  });

  it("closes a microphone granted after the call has already ended", async () => {
    const f = setup();
    const permission = deferred<ActiveRecorder>();
    f.record.mockReturnValueOnce(permission.promise);
    f.session.start();
    f.session.stop();
    permission.resolve(f.recorder);
    await vi.waitFor(() => expect(f.recorder.cancel).toHaveBeenCalledOnce());
    expect(f.onTurn).not.toHaveBeenCalled();
  });

  it("aborts an outstanding request and ignores a late reply after hangup", async () => {
    const pending = deferred<CallReply>();
    const f = setup(vi.fn(() => pending.promise));
    f.session.start();
    f.recorded.resolve(audio);
    await vi.waitFor(() => expect(f.onTurn).toHaveBeenCalledOnce());
    const signal = f.onTurn.mock.calls[0]?.[1];
    f.session.stop();
    expect(signal?.aborted).toBe(true);
    pending.resolve({ voiceNote });
    await Promise.resolve();
    expect(f.playback.play).not.toHaveBeenCalled();
  });

  it("allows replay after autoplay is blocked without charging for another turn", async () => {
    const f = setup();
    f.playback.play.mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"));
    f.session.start();
    f.recorded.resolve(audio);
    await vi.waitFor(() => expect(f.onChange).toHaveBeenLastCalledWith(
      "playbackBlocked", expect.stringContaining("Play reply"),
    ));
    f.session.resumePlayback();
    expect(f.playback.play).toHaveBeenCalledTimes(2);
    expect(f.onTurn).toHaveBeenCalledOnce();
    f.session.stop();
  });

  it("interrupts playback and ignores its completion after a new turn starts", async () => {
    const f = setup();
    const next = deferred<RecordedAudio | null>();
    f.record.mockResolvedValueOnce(f.recorder)
      .mockResolvedValue({ ...f.recorder, done: next.promise });
    f.session.start();
    f.recorded.resolve(audio);
    await vi.waitFor(() => expect(f.playback.play).toHaveBeenCalledOnce());
    const signal = f.playback.play.mock.calls[0]?.[1];
    f.session.start();
    expect(signal?.aborted).toBe(true);
    await vi.waitFor(() => expect(f.record).toHaveBeenCalledTimes(2));
    f.played.resolve();
    await Promise.resolve();
    expect(f.record).toHaveBeenCalledTimes(2);
    f.session.stop();
  });

  it("keeps a text-only result in chat and reports unavailable voice", async () => {
    const f = setup(vi.fn(async () => ({})));
    f.session.start();
    f.recorded.resolve(audio);
    await vi.waitFor(() => expect(f.onChange).toHaveBeenLastCalledWith(
      "error", expect.stringContaining("answer is in chat"),
    ));
    expect(f.playback.play).not.toHaveBeenCalled();
    f.session.stop();
  });

  it("stops on a subscriber access failure without playing or retrying", async () => {
    const f = setup(vi.fn(async () => { throw new WebApiError("subscriber_not_allowed"); }));
    f.session.start();
    f.recorded.resolve(audio);
    await vi.waitFor(() => expect(f.onChange).toHaveBeenLastCalledWith(
      "error", expect.stringContaining("verify your subscription"),
    ));
    expect(f.onTurn).toHaveBeenCalledOnce();
    expect(f.playback.play).not.toHaveBeenCalled();
    f.session.stop();
  });

  it("waits for the user after a silent recording without sending a request", async () => {
    const f = setup();
    f.session.start();
    f.recorded.resolve(null);
    await vi.waitFor(() => expect(f.onChange).toHaveBeenLastCalledWith("ready", ""));
    expect(f.onTurn).not.toHaveBeenCalled();
    f.session.stop();
  });
});
