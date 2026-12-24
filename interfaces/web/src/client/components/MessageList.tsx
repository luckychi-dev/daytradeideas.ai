import { useEffect, useRef } from "react";
import type { ChatMessage } from "../types.js";
import { isNearLatest } from "../message-scroll.js";
import { MentorAvatar } from "./MentorAvatar.js";
import { MessageBubble } from "./MessageBubble.js";

export function MessageList({
  messages,
  sending,
}: {
  messages: ChatMessage[];
  sending: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const followLatestRef = useRef(true);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (messages.at(-1)?.role === "user") followLatestRef.current = true;
    if (followLatestRef.current) list.scrollTop = list.scrollHeight;
  }, [messages, sending]);

  function trackScrollPosition() {
    const list = listRef.current;
    if (list) followLatestRef.current = isNearLatest(list);
  }

  return (
    <div
      ref={listRef}
      className={`message-list ${messages.length === 0 ? "message-list-empty" : ""}`}
      aria-live="polite"
      onScroll={trackScrollPosition}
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
    </div>
  );
}
