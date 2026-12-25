import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "../types.js";
import { MentorAvatar } from "./MentorAvatar.js";

interface MessageBubbleProps {
  message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const money = (price: number, currency: string) =>
    new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(price);
  const cadence = (period: string, interval: number) =>
    interval > 1 ? `${interval} ${period}s` : period;
  return (
    <article className={`message ${isUser ? "message-user" : "message-assistant"}`}>
      {!isUser ? (
        <MentorAvatar size="message" />
      ) : null}
      <div className="message-body">
        <span className="message-author">{isUser ? "You" : "Jason Sen AI Mentor"}</span>
        {message.imageUrls?.length ? (
          <div className={`message-images ${message.imageUrls.length > 1 ? "is-multiple" : ""}`}>
            {message.imageUrls.map((imageUrl, index) => (
              <img
                key={`${message.id}-image-${index}`}
                className="message-image"
                src={imageUrl}
                alt={`Uploaded trading chart ${index + 1}`}
              />
            ))}
          </div>
        ) : null}
        <div className="message-text">
          <ReactMarkdown>{message.text}</ReactMarkdown>
        </div>
        {message.audioUrl ? (
          <audio
            className="message-audio"
            controls
            autoPlay={!isUser && message.autoPlayAudio !== false}
            playsInline
            preload="metadata"
            aria-label={isUser ? "Your voice note" : "Jason Sen voice reply"}
            src={message.audioUrl}
          />
        ) : null}
        {message.plans?.length ? (
          <div className="plan-links" aria-label="Available membership plans">
            {message.plans.map((plan) => (
              <a
                key={plan.productId}
                href={plan.purchaseUrl}
                target="_blank"
                rel="noreferrer"
              >
                <span>
                  <strong>{plan.name}</strong>
                  <small>
                    {money(plan.price, plan.currency)} / {cadence(plan.billingPeriod, plan.billingInterval)}
                  </small>
                </span>
                <b>View plan ↗</b>
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
