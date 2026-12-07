import { WebApiError } from "./api.js";
import { startRecording, type ActiveRecorder, type RecordedAudio } from "./media.js";
import type { VoiceNote } from "./types.js";
import { createVoicePlayback, type VoicePlayback } from "./voice-playback.js";

export type CallState =
  "starting" | "listening" | "thinking" | "speaking" | "ready" | "playbackBlocked" | "error";

export interface CallReply {
  voiceNote?: VoiceNote;
}

interface VoiceCallOptions {
  onTurn(audio: RecordedAudio, signal: AbortSignal): Promise<CallReply>;
  onChange(state: CallState, error: string): void;
  record?: typeof startRecording;
  playback?: VoicePlayback;
}

function callError(error: unknown): string {
  if (error instanceof WebApiError) {
    if (error.code === "daily_voice_limit_reached") return "You have reached today's voice limit.";
    if (error.code === "daily_message_limit_reached") return "You have reached today's message limit.";
    if (error.code === "subscriber_not_allowed") return "Please verify your subscription to continue.";
    if (error.code === "monthly_budget_reached") return "The mentor has reached its service budget.";
    if (error.code === "no_speech_detected") return "No speech was detected. Please try again.";
    return "The voice reply is unavailable. Please try again or use chat.";
  }
  if (error instanceof Error && error.name === "NotAllowedError") {
    return "Allow microphone access in your browser, then try again.";
  }
  return error instanceof Error ? error.message : "Please end the call and try again.";
}

export class VoiceCallSession {
  private controller: AbortController | undefined;
  private recorder: ActiveRecorder | undefined;
  private pendingReply: VoiceNote | undefined;
  private readonly playback: VoicePlayback;

  constructor(private readonly options: VoiceCallOptions) {
    this.playback = options.playback ?? createVoicePlayback();
  }

  start(): void {
    this.stop();
    this.controller = new AbortController();
    void this.listen(this.controller.signal);
  }

  stop(): void {
    this.controller?.abort();
    this.recorder?.cancel();
    this.recorder = undefined;
    this.pendingReply = undefined;
    this.playback.stop();
  }

  finishQuestion(): void {
    void this.recorder?.stop();
  }

  resumePlayback(): void {
    if (this.controller && !this.controller.signal.aborted && this.pendingReply) {
      void this.playReply(this.controller.signal);
    }
  }

  private async listen(signal: AbortSignal): Promise<void> {
    if (signal.aborted) return;
    this.options.onChange("starting", "");
    try {
      const recorder = await (this.options.record ?? startRecording)({
        autoStopSilence: true,
        maxMs: 60_000,
        noSpeechMs: 12_000,
        silenceMs: 1400,
      });
      if (signal.aborted) { recorder.cancel(); return; }
      this.recorder = recorder;
      this.options.onChange("listening", "");
      const audio = await recorder.done;
      if (signal.aborted) return;
      this.recorder = undefined;
      if (!audio) { this.options.onChange("ready", ""); return; }
      this.options.onChange("thinking", "");
      const reply = await this.options.onTurn(audio, signal);
      if (signal.aborted) return;
      if (!reply.voiceNote) {
        throw new Error("Jason's voice is unavailable. Your answer is in chat; try again shortly.");
      }
      this.pendingReply = reply.voiceNote;
      await this.playReply(signal);
    } catch (error) {
      if (!signal.aborted) this.options.onChange("error", callError(error));
    }
  }

  private async playReply(signal: AbortSignal): Promise<void> {
    if (signal.aborted || !this.pendingReply) return;
    this.options.onChange("speaking", "");
    try {
      await this.playback.play(this.pendingReply, signal);
      if (signal.aborted) return;
      this.pendingReply = undefined;
      void this.listen(signal);
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof Error && error.name === "NotAllowedError") {
        this.options.onChange("playbackBlocked", "Tap Play reply to hear Jason.");
      } else {
        this.pendingReply = undefined;
        this.options.onChange("error", callError(error));
      }
    }
  }
}
