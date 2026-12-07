import type {
  AuthState,
  ChatResponse,
  ConversationMessage,
  ConversationSummary,
  ImageInput,
  MemoryCategory,
  MemoryItem,
  MemoryStatus,
  PlanLink,
  SupportResponse,
  VerifyResult,
  VoiceResponse,
  WebBackendPort,
  WebIdentity,
} from "./backend-client.js";
import { BackendTransport } from "./backend-transport.js";
import {
  authStatus, chat, chatImage, chatVoice, plans, requestCode,
  supportChat, unbind, verifyCode,
} from "./web-backend-chat.js";
import {
  conversationHistory, createConversation, listConversations,
} from "./web-backend-conversations.js";
import {
  clearMemory, createMemoryItem, deleteMemoryItem, disableMemory,
  enableMemory, memoryStatus, updateMemoryItem,
} from "./web-backend-memory.js";

export class WebBackendClient implements WebBackendPort {
  private readonly transport: BackendTransport;

  constructor(baseUrl: string, serviceToken: string) {
    this.transport = new BackendTransport(baseUrl, serviceToken);
  }

  authStatus(identity: WebIdentity): Promise<AuthState> {
    return authStatus(this.transport, identity);
  }

  plans(): Promise<PlanLink[]> {
    return plans(this.transport);
  }

  requestCode(identity: WebIdentity, email: string): Promise<void> {
    return requestCode(this.transport, identity, email);
  }

  verifyCode(identity: WebIdentity, code: string): Promise<VerifyResult> {
    return verifyCode(this.transport, identity, code);
  }

  unbind(identity: WebIdentity): Promise<void> {
    return unbind(this.transport, identity);
  }

  chat(
    identity: WebIdentity,
    text: string,
    requestId: string,
    conversationId?: string,
  ): Promise<ChatResponse> {
    return chat(this.transport, identity, text, requestId, conversationId);
  }

  chatVoice(
    identity: WebIdentity,
    audioBase64: string,
    mimeType: string,
    durationSeconds: number,
    requestId: string,
    conversationId?: string,
  ): Promise<VoiceResponse> {
    return chatVoice(
      this.transport,
      identity,
      audioBase64,
      mimeType,
      durationSeconds,
      requestId,
      conversationId,
    );
  }

  chatImage(
    identity: WebIdentity,
    image: ImageInput,
    requestId: string,
  ): Promise<ChatResponse> {
    return chatImage(this.transport, identity, image, requestId);
  }

  supportChat(
    identity: WebIdentity,
    text: string,
    requestId: string,
  ): Promise<SupportResponse> {
    return supportChat(this.transport, identity, text, requestId);
  }

  listConversations(identity: WebIdentity): Promise<ConversationSummary[]> {
    return listConversations(this.transport, identity);
  }

  createConversation(identity: WebIdentity): Promise<ConversationSummary> {
    return createConversation(this.transport, identity);
  }

  conversationHistory(
    identity: WebIdentity,
    conversationId: string,
  ): Promise<{ conversation: ConversationSummary; messages: ConversationMessage[] }> {
    return conversationHistory(this.transport, identity, conversationId);
  }

  memoryStatus(identity: WebIdentity): Promise<MemoryStatus> {
    return memoryStatus(this.transport, identity);
  }

  enableMemory(identity: WebIdentity): Promise<void> {
    return enableMemory(this.transport, identity);
  }

  disableMemory(identity: WebIdentity): Promise<void> {
    return disableMemory(this.transport, identity);
  }

  createMemoryItem(
    identity: WebIdentity,
    input: { category: MemoryCategory; content: string },
  ): Promise<MemoryItem> {
    return createMemoryItem(this.transport, identity, input);
  }

  updateMemoryItem(
    identity: WebIdentity,
    id: string,
    input: { category: MemoryCategory; content: string },
  ): Promise<MemoryItem> {
    return updateMemoryItem(this.transport, identity, id, input);
  }

  deleteMemoryItem(identity: WebIdentity, id: string): Promise<void> {
    return deleteMemoryItem(this.transport, identity, id);
  }

  clearMemory(identity: WebIdentity): Promise<void> {
    return clearMemory(this.transport, identity);
  }
}
