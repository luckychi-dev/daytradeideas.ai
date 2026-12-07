import { afterEach, describe, expect, it, vi } from "vitest";
import { startVoiceActivity } from "./voice-activity.js";

afterEach(() => vi.useRealTimers());

describe("Telegram voice preparation indicator", () => {
  it("refreshes while preparing, avoids overlapping calls, and stops after delivery", async () => {
    vi.useFakeTimers();
    let release!: () => void;
    const first = new Promise<void>((resolve) => { release = resolve; });
    const sendTyping = vi.fn()
      .mockImplementationOnce(() => first)
      .mockResolvedValue(undefined);
    const stop = startVoiceActivity({ sendTyping }, 20);
    await vi.advanceTimersByTimeAsync(12000);
    expect(sendTyping).toHaveBeenCalledOnce();
    release();
    await vi.advanceTimersByTimeAsync(4000);
    expect(sendTyping).toHaveBeenCalledTimes(2);
    expect(sendTyping).toHaveBeenLastCalledWith(20, "record_voice");
    stop();
    await vi.advanceTimersByTimeAsync(12000);
    expect(sendTyping).toHaveBeenCalledTimes(2);
  });

  it("treats a failed status update as advisory and can refresh again", async () => {
    vi.useFakeTimers();
    const sendTyping = vi.fn().mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue(undefined);
    const stop = startVoiceActivity({ sendTyping }, 20);
    await vi.advanceTimersByTimeAsync(4000);
    expect(sendTyping).toHaveBeenCalledTimes(2);
    stop();
  });
});
