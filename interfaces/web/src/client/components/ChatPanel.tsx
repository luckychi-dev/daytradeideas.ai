import { useEffect, useState } from "react";
import { sendImages, sendMessage, WebApiError } from "../api.js";
import type { PreparedImage } from "../media.js";
import type { ChatMessage } from "../types.js";
import { Composer } from "./Composer.js";
import { ConversationSidebar } from "./ConversationSidebar.js";
import { MemoryPanel } from "./MemoryPanel.js";
import { MessageList } from "./MessageList.js";
import { ChatIcon, PlusIcon } from "../icons.js";
import { chatError } from "../chat-errors.js";
import { useConversationHistory } from "../useConversationHistory.js";
import { useVoiceChat } from "../useVoiceChat.js";
import { VoiceCallPanel } from "./VoiceCallPanel.js";

interface ChatPanelProps {
  canUseMedia: boolean;
  callActive: boolean;
  onCallClose(): void;
  onCallBusyChange(busy: boolean): void;
  initialMessages?: ChatMessage[];
  onAuthenticationRequired(): void;
}

export function ChatPanel({
  canUseMedia,
  callActive,
  onCallClose,
  onCallBusyChange,
  initialMessages = [],
  onAuthenticationRequired,
}: ChatPanelProps) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [composerBusy, setComposerBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const thread = useConversationHistory(handleError);
  const messages = thread.messages.length === 0 && initialMessages.length > 0
    ? initialMessages : thread.messages;
  const processVoice = useVoiceChat(
    thread.appendMessages,
    (busy) => { setSending(busy); if (busy) setError(""); },
    handleError,
  );

  useEffect(() => {
    onCallBusyChange(sending || composerBusy);
    return () => onCallBusyChange(false);
  }, [sending, composerBusy, onCallBusyChange]);

  function handleError(caught: unknown) {
    if (caught instanceof WebApiError && caught.code === "subscriber_not_allowed") {
      onAuthenticationRequired();
    }
    setError(chatError(caught));
  }

  function appendReply(request: string, response: {
    text: string;
    sources: ChatMessage["sources"];
    plans?: ChatMessage["plans"];
  }) {
    if (!response.text?.trim()) throw new WebApiError("empty_response");
    thread.setMessages((current) => [
      ...current,
      {
        id: `assistant-${request}`,
        role: "assistant",
        text: response.text,
        sources: response.sources ?? [],
        ...(response.plans ? { plans: response.plans } : {}),
      },
    ]);
  }

  async function submitText(question: string) {
    if (sending) return;
    const conversationId = thread.activeId ?? (await thread.startNew())?.id;
    if (!conversationId) return;
    const request = crypto.randomUUID();
    thread.setMessages((current) => [
      ...current,
      { id: `user-${request}`, role: "user", text: question },
    ]);
    setSending(true);
    setError("");
    try {
      const response = await sendMessage(question, conversationId);
      appendReply(request, response);
      await thread.recordResponse(response.conversationId);
    } catch (caught) {
      handleError(caught);
    } finally {
      setSending(false);
    }
  }

  async function submitImage(images: PreparedImage[], text: string) {
    if (sending) return;
    const conversationId = thread.activeId ?? (await thread.startNew())?.id;
    if (!conversationId) return;
    const request = crypto.randomUUID();
    const question = text || (images.length > 1 ? "Review these trading charts." : "Review this trading chart.");
    thread.setMessages((current) => [
      ...current,
      {
        id: `user-${request}`,
        role: "user",
        text: question,
        imageUrls: images.map((image) => image.dataUrl),
      },
    ]);
    setSending(true);
    setError("");
    try {
      const response = await sendImages(images, question, conversationId);
      appendReply(request, response);
      await thread.recordResponse(response.conversationId);
    } catch (caught) {
      handleError(caught);
    } finally {
      setSending(false);
    }
  }

  async function submitVoice(audio: Parameters<typeof processVoice>[0]) {
    const conversationId = thread.activeId ?? (await thread.startNew())?.id;
    if (!conversationId) return;
    try {
      const response = await processVoice(audio, undefined, conversationId);
      await thread.recordResponse(response.conversationId);
    } catch {
      // The shared voice handler has already surfaced the error in the composer.
    }
  }

  async function submitCallTurn(
    audio: Parameters<typeof processVoice>[0],
    signal: AbortSignal,
  ) {
    const conversationId = thread.activeId ?? (await thread.startNew())?.id;
    if (!conversationId) throw new WebApiError("conversation_unavailable");
    const response = await processVoice(audio, signal, conversationId);
    await thread.recordResponse(response.conversationId);
    return response.voiceNote ? { voiceNote: response.voiceNote } : {};
  }

  const activeTitle = thread.conversations.find(
    (conversation) => conversation.id === thread.activeId,
  )?.title ?? "New conversation";
  const interactionsDisabled = sending || callActive || thread.loading || thread.creating;

  return (
    <div className="chat-workspace">
      <ConversationSidebar
        conversations={thread.conversations}
        activeId={thread.activeId}
        open={sidebarOpen}
        creating={thread.creating}
        disabled={interactionsDisabled}
        onClose={() => setSidebarOpen(false)}
        onNew={() => { void thread.startNew(); setSidebarOpen(false); }}
        onSelect={(id) => { void thread.open(id); setSidebarOpen(false); }}
        onOpenMemory={() => { setSidebarOpen(false); setMemoryOpen(true); }}
      />
      <div className="chat-panel">
        <div className="mobile-chat-bar">
          <button type="button" aria-label="Open conversation history" onClick={() => setSidebarOpen(true)}>
            <ChatIcon />
          </button>
          <strong>{activeTitle}</strong>
          <button type="button" aria-label="Start a new conversation" disabled={interactionsDisabled} onClick={() => void thread.startNew()}>
            <PlusIcon />
          </button>
        </div>
        <MessageList messages={messages} sending={sending} />
        {error ? <p className="chat-error" role="alert">{error}</p> : null}
        <Composer
          canUseMedia={canUseMedia}
          disabled={interactionsDisabled}
          onBusyChange={setComposerBusy}
          onSendText={submitText}
          onSendImage={submitImage}
          onSendVoice={submitVoice}
          onAuthenticationRequired={onAuthenticationRequired}
        />
        <VoiceCallPanel
          active={canUseMedia && callActive}
          onClose={onCallClose}
          onTurn={submitCallTurn}
        />
        <p className="composer-note">Educational guidance only. No trade execution.</p>
      </div>
      <MemoryPanel open={memoryOpen} onClose={() => setMemoryOpen(false)} />
    </div>
  );
}
