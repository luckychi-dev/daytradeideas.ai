import { useEffect, useRef } from "react";
import type { ChatMessage } from "../types.js";
import { MentorAvatar } from "./MentorAvatar.js";
import { MessageBubble } from "./MessageBubble.js";

export function MessageList({
  messages,
  sending,
}: {
  messages: ChatMessage[];
  sending: boolean;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  return (
    <div
      className={`message-list ${messages.length === 0 ? "message-list-empty" : ""}`}
      aria-live="polite"
    >
      {messages.length === 0 ? (
        <section className="empty-state">
          <MentorAvatar size="large" />
          <h1>What can I help you with?</h1>
          <p>
            Ask about a setup, risk management, market conditions or a decision
            you are working through.
          </p>
        </section>
      ) : messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      {sending ? (
        <div className="thinking" aria-label="AI mentor is thinking">
          <span /><span /><span />
        </div>
      ) : null}
      <div ref={endRef} />
    </div>
  );
}
