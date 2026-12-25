import {
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { PreparedImage, RecordedAudio } from "../media.js";
import { ImageIcon, MicIcon, SendIcon, StopIcon } from "../icons.js";
import { ImageAttachments, VoiceAttachment } from "./ComposerAttachments.js";
import { useComposerImage } from "../useComposerImage.js";
import { useVoiceDraft } from "../useVoiceDraft.js";

interface ComposerProps {
  canUseMedia: boolean;
  disabled: boolean;
  onBusyChange(busy: boolean): void;
  onSendImage(images: PreparedImage[], text: string): Promise<void>;
  onSendText(text: string): Promise<void>;
  onSendVoice(audio: RecordedAudio): Promise<void>;
  onAuthenticationRequired(): void;
}

export function Composer({
  canUseMedia,
  disabled,
  onBusyChange,
  onSendImage,
  onSendText,
  onSendVoice,
  onAuthenticationRequired,
}: ComposerProps) {
  const [text, setText] = useState("");
  const imageDraft = useComposerImage(canUseMedia, onAuthenticationRequired);
  const {
    images,
    busy: imageBusy,
    error: imageError,
    dragging,
    fileRef,
    choose,
    clear: clearImages,
    remove: removeImage,
    dragProps,
  } = imageDraft;
  const voiceDraft = useVoiceDraft(onSendVoice);
  const {
    recorder,
    recordedSeconds,
    voice,
    previewUrl,
    sending: voiceBusy,
    error: voiceError,
  } = voiceDraft;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || voiceBusy || imageBusy) return;
    if (voice) {
      await voiceDraft.send();
      return;
    }
    const question = text.trim();
    if (images.length > 0) {
      const selected = images;
      setText("");
      clearImages();
      await onSendImage(selected, question);
      return;
    }
    if (!question) return;
    setText("");
    await onSendText(question);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  const busy = disabled || voiceBusy || imageBusy || Boolean(recorder);
  useEffect(() => {
    onBusyChange(busy || Boolean(voice) || images.length > 0);
  }, [busy, voice, images, onBusyChange]);
  return (
    <form
      className={`composer ${dragging ? "is-dragging" : ""}`}
      onSubmit={submit}
      {...dragProps}
    >
      {dragging ? (
        <div className="image-drop-overlay" aria-hidden="true">
          <ImageIcon size={24} />
          <strong>Drop chart images</strong>
        </div>
      ) : null}
      {images.length > 0 ? (
        <ImageAttachments images={images} onRemove={removeImage} />
      ) : null}
      {voice ? (
        <VoiceAttachment
          voice={voice}
          previewUrl={previewUrl}
          disabled={voiceBusy}
          onRemove={voiceDraft.remove}
        />
      ) : null}
      <div className="composer-input">
        <label className="sr-only" htmlFor="mentor-message">Message the AI mentor</label>
        <textarea
          id="mentor-message"
          rows={1}
          maxLength={8000}
          placeholder={
            voice
              ? "Voice note ready — send or remove it to type."
              : images.length > 0
                ? "Ask about these charts…"
                : canUseMedia
                  ? "Ask about a trade or market…"
                  : "Ask about plans or account access…"
          }
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={busy || Boolean(voice)}
        />
        <div className="composer-actions">
          <input
            ref={fileRef}
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg"
            multiple
            aria-label="Choose chart images"
            disabled={!canUseMedia}
            onChange={(event) => void choose(event.target.files ?? undefined)}
          />
          <button
            className="composer-tool"
            type="button"
            aria-label={canUseMedia ? "Attach chart images" : "Sign in to attach charts"}
            title={canUseMedia ? "Attach up to four charts" : "Sign in to attach charts"}
            disabled={canUseMedia && (busy || Boolean(recorder) || Boolean(voice))}
            onClick={() => {
              if (canUseMedia) fileRef.current?.click();
              else onAuthenticationRequired();
            }}
          >
            <ImageIcon />
          </button>
          <button
            className={`composer-tool ${recorder ? "is-recording" : ""}`}
            type="button"
            aria-label={
              canUseMedia
                ? recorder ? "Stop recording" : "Record voice note"
                : "Sign in to record a voice note"
            }
            title={canUseMedia ? recorder ? "Stop recording" : "Voice note" : "Sign in to record"}
            disabled={
              canUseMedia &&
              (disabled || imageBusy || voiceBusy || images.length > 0 || Boolean(voice))
            }
            onClick={() => {
              if (canUseMedia) void voiceDraft.toggleRecording();
              else onAuthenticationRequired();
            }}
          >
            {recorder ? <StopIcon /> : <MicIcon />}
          </button>
          <button
            className="composer-send"
            type="submit"
            aria-label="Send message"
            disabled={busy || (!text.trim() && images.length === 0 && !voice)}
          >
            <SendIcon />
          </button>
        </div>
      </div>
      {recorder ? (
        <div className="recording-status" role="status">
          <span />
          Recording {Math.floor(recordedSeconds / 60)}:
          {String(recordedSeconds % 60).padStart(2, "0")}
          <button type="button" onClick={() => void voiceDraft.stopRecording()}>Stop</button>
        </div>
      ) : null}
      {voiceError ? <p className="composer-error" role="alert">{voiceError}</p> : null}
      {imageError ? <p className="composer-error" role="alert">{imageError}</p> : null}
    </form>
  );
}
