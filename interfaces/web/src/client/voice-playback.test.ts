import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VoiceNote } from "./types.js";
import { createVoicePlayback } from "./voice-playback.js";

class TestAudio {
  static instances: TestAudio[] = [];
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(async () => {});
  pause = vi.fn();
  load = vi.fn();
  setAttribute = vi.fn();
  removeAttribute = vi.fn();
  constructor(readonly src: string) { TestAudio.instances.push(this); }
}

const note: VoiceNote = {
  audioBase64: "T2dnUw==", mimeType: "audio/ogg", model: "chatterbox-opus",
  voiceId: "Jason Sen 01", durationSeconds: 4,
};

beforeEach(() => {
  TestAudio.instances = [];
  vi.stubGlobal("Audio", TestAudio);
});
afterEach(() => vi.unstubAllGlobals());

describe("Jason voice playback", () => {
  it("waits for the generated audio to finish and releases its source", async () => {
    const playback = createVoicePlayback();
    const finished = vi.fn();
    const done = playback.play(note, new AbortController().signal).then(finished);
    const audio = TestAudio.instances[0];
    expect(audio?.src).toBe("data:audio/ogg;base64,T2dnUw==");
    await Promise.resolve();
    expect(finished).not.toHaveBeenCalled();
    audio?.onended?.();
    await done;
    expect(finished).toHaveBeenCalledOnce();
    expect(audio?.pause).toHaveBeenCalled();
    expect(audio?.removeAttribute).toHaveBeenCalledWith("src");
  });

  it("cancels audio immediately on hangup and settles the pending playback", async () => {
    const controller = new AbortController();
    const done = createVoicePlayback().play(note, controller.signal);
    const rejected = expect(done).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await rejected;
    expect(TestAudio.instances[0]?.pause).toHaveBeenCalledOnce();
    expect(TestAudio.instances[0]?.onended).toBeNull();
  });

  it("reports autoplay rejection so a user can tap Play reply", async () => {
    const playback = createVoicePlayback();
    const blocked = new DOMException("Blocked", "NotAllowedError");
    vi.stubGlobal("Audio", class extends TestAudio {
      override play = vi.fn(async () => { throw blocked; });
    });
    await expect(playback.play(note, new AbortController().signal)).rejects.toBe(blocked);
    expect(TestAudio.instances[0]?.removeAttribute).toHaveBeenCalledWith("src");
  });

  it("does not create an audio player after the call is cancelled", () => {
    const controller = new AbortController();
    controller.abort();
    expect(() => createVoicePlayback().play(note, controller.signal))
      .toThrow(expect.objectContaining({ name: "AbortError" }));
    expect(TestAudio.instances).toHaveLength(0);
  });
});
