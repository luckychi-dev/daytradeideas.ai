import type { PreparedImage, RecordedAudio } from "../media.js";
import { CloseIcon } from "../icons.js";

export function ImageAttachments({
  images,
  onRemove,
}: {
  images: PreparedImage[];
  onRemove(index: number): void;
}) {
  if (images.length === 0) return null;
  return (
    <div className="attachment-previews" aria-label={`${images.length} chart images ready to send`}>
      {images.map((image, index) => (
        <div className="attachment-preview" key={`${image.name}-${index}`}>
          <img src={image.dataUrl} alt={`Chart ${index + 1} ready to send`} />
          <span aria-hidden="true">{index + 1}</span>
          <button
            type="button"
            aria-label={`Remove chart ${index + 1}`}
            onClick={() => onRemove(index)}
          >
            <CloseIcon />
          </button>
        </div>
      ))}
    </div>
  );
}

export function VoiceAttachment({
  voice,
  previewUrl,
  disabled,
  onRemove,
}: {
  voice: RecordedAudio;
  previewUrl: string;
  disabled: boolean;
  onRemove(): void;
}) {
  if (!previewUrl) return null;
  return (
    <div className="voice-attachment">
      <div>
        <strong>Voice note ready</strong>
        <small>{voice.durationSeconds}s · tap Send when ready</small>
      </div>
      <audio
        controls
        playsInline
        preload="metadata"
        aria-label="Recorded voice note ready to send"
        src={previewUrl}
      />
      <button
        type="button"
        aria-label="Remove recorded voice note"
        disabled={disabled}
        onClick={onRemove}
      >
        <CloseIcon />
      </button>
    </div>
  );
}
