import type { ConversationSummary } from "../types.js";
import {
  ChatIcon,
  ChevronIcon,
  CloseIcon,
  PlusIcon,
  SparkIcon,
} from "../icons.js";

interface ConversationSidebarProps {
  conversations: ConversationSummary[];
  activeId: string | null;
  open: boolean;
  creating: boolean;
  disabled: boolean;
  onClose(): void;
  onNew(): void;
  onSelect(id: string): void;
  onOpenMemory(): void;
}

function recentLabel(value: string): string {
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function ConversationSidebar({
  conversations,
  activeId,
  open,
  creating,
  disabled,
  onClose,
  onNew,
  onSelect,
  onOpenMemory,
}: ConversationSidebarProps) {
  return (
    <>
      <button
        className={`sidebar-scrim ${open ? "is-open" : ""}`}
        type="button"
        tabIndex={-1}
        aria-label="Close conversation history"
        onClick={onClose}
      />
      <aside
        className={`conversation-sidebar ${open ? "is-open" : ""}`}
        aria-label="Conversation history"
      >
        <div className="conversation-sidebar-head">
          <div>
            <span className="sidebar-eyebrow">Jason Sen AI</span>
            <h2>Conversations</h2>
          </div>
          <button
            className="sidebar-close"
            type="button"
            aria-label="Close conversation history"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <button
          className="new-conversation"
          type="button"
          disabled={creating || disabled}
          onClick={onNew}
        >
          <PlusIcon />
          <span>{creating ? "Starting…" : "New conversation"}</span>
        </button>
        <nav className="conversation-list" aria-label="Recent conversations">
          <span className="conversation-list-label">Recent</span>
          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              className="conversation-link"
              type="button"
              disabled={disabled}
              aria-current={conversation.id === activeId ? "page" : undefined}
              onClick={() => onSelect(conversation.id)}
            >
              <ChatIcon />
              <span>
                <strong>{conversation.title}</strong>
                <small>{recentLabel(conversation.lastMessageAt)}</small>
              </span>
            </button>
          ))}
        </nav>
        <button className="memory-link" type="button" onClick={onOpenMemory}>
          <span className="memory-link-icon"><SparkIcon /></span>
          <span>
            <strong>Jason’s memory</strong>
            <small>Review what carries across chats</small>
          </span>
          <ChevronIcon />
        </button>
      </aside>
    </>
  );
}
