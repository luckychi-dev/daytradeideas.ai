import { useEffect, useRef, useState } from "react";
import type { RecordedAudio } from "../media.js";
import { MicIcon, PhoneIcon } from "../icons.js";
import { VoiceCallSession, type CallReply, type CallState } from "../voice-call.js";
import { MentorAvatar } from "./MentorAvatar.js";

interface VoiceCallPanelProps {
  active: boolean;
  onClose(): void;
  onTurn(audio: RecordedAudio, signal: AbortSignal): Promise<CallReply>;
}

const statusCopy: Record<CallState, string> = {
  starting: "Connecting your microphone…",
  listening: "Listening…",
  thinking: "Jason is preparing your voice reply…",
  speaking: "Jason is speaking…",
  ready: "Tap below when you are ready to speak.",
  playbackBlocked: "Jason's reply is ready to play.",
  error: "The voice call could not continue.",
};

function callDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function VoiceCallPanel({ active, onClose, onTurn }: VoiceCallPanelProps) {
  const [state, setState] = useState<CallState>("starting");
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const sessionRef = useRef<VoiceCallSession | null>(null);
  const turnRef = useRef(onTurn);

  useEffect(() => { turnRef.current = onTurn; }, [onTurn]);

  useEffect(() => {
    if (!active) return;
    const session = new VoiceCallSession({
      onTurn: (audio, signal) => turnRef.current(audio, signal),
      onChange: (next, message) => { setState(next); setError(message); },
    });
    sessionRef.current = session;
    session.start();
    return () => {
      session.stop();
      sessionRef.current = null;
    };
  }, [active]);

  useEffect(() => {
    if (!active) {
      setElapsed(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  function endCall() {
    sessionRef.current?.stop();
    onClose();
  }

  if (!active) return null;
  return (
    <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Voice call"
      onKeyDown={(event) => { if (event.key === "Escape") endCall(); }}>
      <section className={`call-card call-state-${state}`}>
        <header className="call-topbar">
          <span className="call-live"><i /> In call</span>
          <span className="call-timer">{callDuration(elapsed)}</span>
        </header>
        <div className="call-body">
          <div className={`call-avatar ${state === "speaking" || state === "listening" ? "is-live" : ""}`}>
            <MentorAvatar size="large" />
            <span className="call-signal"><i /><i /><i /></span>
          </div>
          <p className="call-kicker">JASON SEN AI MENTOR</p>
          <h2>Jason Sen</h2>
          <p className="call-status" aria-live="polite">{statusCopy[state]}</p>
          {error ? <p className="call-error" role="alert">{error}</p> : null}
          <div className="call-wave" aria-hidden="true">
            {Array.from({ length: 24 }, (_, index) => <i key={index} />)}
          </div>
        </div>
        <footer className="call-controls">
          {state === "ready" || state === "error" ? (
            <button className="call-retry" type="button" onClick={() => sessionRef.current?.start()}>
              <MicIcon /> <span>Start speaking</span>
            </button>
          ) : null}
          {state === "listening" ? (
            <button className="call-retry" type="button" onClick={() => sessionRef.current?.finishQuestion()}>
              <MicIcon /> <span>Send question</span>
            </button>
          ) : null}
          {state === "speaking" ? (
            <button className="call-retry" type="button" onClick={() => sessionRef.current?.start()}>
              <MicIcon /> <span>Speak now</span>
            </button>
          ) : null}
          {state === "playbackBlocked" ? (
            <button className="call-retry" type="button" onClick={() => sessionRef.current?.resumePlayback()}>
              <span>Play reply</span>
            </button>
          ) : null}
          <button className="call-end" type="button" onClick={endCall} autoFocus>
            <PhoneIcon size={28} />
            <span>End call</span>
          </button>
          <p className="call-note">Audio is not stored · Educational guidance only</p>
        </footer>
      </section>
    </div>
  );
}
