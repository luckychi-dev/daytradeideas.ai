import { useEffect, useRef } from "react";
import { sendVoice, WebApiError } from "./api.js";
import type { RecordedAudio } from "./media.js";
import type { ChatMessage } from "./types.js";

export function useVoiceChat(
  append: (messages: ChatMessage[]) => void,
  setSending: (sending: boolean) => void,
  handleError: (error: unknown) => void,
) {
  const audioUrls = useRef<string[]>([]);
  useEffect(() => () => {
    audioUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  return async (
    audio: RecordedAudio,
    signal?: AbortSignal,
    conversationId?: string,
  ) => {
    signal?.throwIfAborted();
    const request = crypto.randomUUID();
    setSending(true);
    try {
      const response = await sendVoice(audio, signal, conversationId);
      signal?.throwIfAborted();
      if (!response.text?.trim() || !response.transcript?.trim()) {
        throw new WebApiError("empty_response");
      }
      const audioUrl = URL.createObjectURL(audio.blob);
      audioUrls.current.push(audioUrl);
      append([
        { id: `user-${request}`, role: "user", text: response.transcript, audioUrl },
        {
          id: `assistant-${request}`,
          role: "assistant",
          text: response.text,
          sources: response.sources,
          autoPlayAudio: !signal,
          ...(response.voiceNote ? {
            audioUrl: `data:${response.voiceNote.mimeType};base64,${response.voiceNote.audioBase64}`,
          } : {}),
        },
      ]);
      return response;
    } catch (error) {
      if (!signal?.aborted) handleError(error);
      throw error;
    } finally {
      setSending(false);
    }
  };
}
