import { useCallback, useEffect, useRef, useState } from "react";
import {
  createConversation,
  getConversationMessages,
  getConversations,
} from "./api.js";
import type {
  ChatMessage,
  ConversationMessage,
  ConversationSummary,
} from "./types.js";

function chatMessage(message: ConversationMessage): ChatMessage {
  return {
    id: message.id,
    role: message.role,
    text: message.content,
  };
}

export function useConversationHistory(onError: (error: unknown) => void) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const loadSequence = useRef(0);
  const initialized = useRef(false);
  const errorHandler = useRef(onError);
  errorHandler.current = onError;

  const refresh = useCallback(async () => {
    const result = await getConversations();
    setConversations(result.conversations);
    return result.conversations;
  }, []);

  const open = useCallback(async (conversationId: string) => {
    const sequence = ++loadSequence.current;
    setActiveId(conversationId);
    setLoading(true);
    try {
      const history = await getConversationMessages(conversationId);
      if (sequence !== loadSequence.current) return;
      setMessages(history.messages.map(chatMessage));
    } catch (error) {
      if (sequence === loadSequence.current) errorHandler.current(error);
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, []);

  const startNew = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    try {
      const { conversation } = await createConversation();
      setConversations((current) => [
        conversation,
        ...current.filter((item) => item.id !== conversation.id),
      ]);
      ++loadSequence.current;
      setActiveId(conversation.id);
      setMessages([]);
      setLoading(false);
      return conversation;
    } catch (error) {
      errorHandler.current(error);
      return null;
    } finally {
      setCreating(false);
    }
  }, [creating]);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void (async () => {
      try {
        const items = await refresh();
        const first = items[0] ?? (await createConversation()).conversation;
        if (items.length === 0) setConversations([first]);
        await open(first.id);
      } catch (error) {
        setLoading(false);
        errorHandler.current(error);
      }
    })();
  }, [open, refresh]);

  const recordResponse = useCallback(async (conversationId: string) => {
    setActiveId(conversationId);
    await refresh().catch((error) => errorHandler.current(error));
  }, [refresh]);

  const appendMessages = useCallback((items: ChatMessage[]) => {
    setMessages((current) => [...current, ...items]);
  }, []);

  return {
    conversations,
    activeId,
    messages,
    loading,
    creating,
    setMessages,
    appendMessages,
    startNew,
    open,
    recordResponse,
    refresh,
  };
}
