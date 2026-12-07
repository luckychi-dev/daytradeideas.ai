import type { VoiceNote } from "./types.js";

export interface VoicePlayback {
  play(note: VoiceNote, signal: AbortSignal): Promise<void>;
  stop(): void;
}

export function createVoicePlayback(): VoicePlayback {
  let cancel: (() => void) | undefined;
  return {
    stop() { cancel?.(); },
    play(note, signal) {
      cancel?.();
      signal.throwIfAborted();
      const audio = new Audio(`data:${note.mimeType};base64,${note.audioBase64}`);
      audio.setAttribute("playsinline", "");
      return new Promise<void>((resolve, reject) => {
        let settled = false;
        const finish = (error?: unknown) => {
          if (settled) return;
          settled = true;
          signal.removeEventListener("abort", stop);
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
          cancel = undefined;
          if (error) reject(error);
          else resolve();
        };
        const stop = () => finish(new DOMException("Playback stopped.", "AbortError"));
        cancel = stop;
        signal.addEventListener("abort", stop, { once: true });
        audio.onended = () => finish();
        audio.onerror = () => finish(new Error("Jason's reply could not be played. Read it in chat."));
        void audio.play().catch(finish);
      });
    },
  };
}
