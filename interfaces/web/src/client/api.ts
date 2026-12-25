import type { PreparedImage, RecordedAudio } from "./media.js";
import type {
  ChatSource,
  ConversationMessage,
  ConversationSummary,
  MemoryCategory,
  MemoryItem,
  MemoryStatus,
  PlanLink,
  SessionData,
  VerifyResult,
  VoiceNote,
} from "./types.js";
import { resolveApiBaseUrl } from "./api-url.js";

const API_BASE_URL = resolveApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL,
  import.meta.env.PROD,
);

export class WebApiError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

async function request<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method?: string,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    credentials: "include",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal ? { signal } : {}),
  });
  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) throw new WebApiError(payload?.error ?? "request_failed");
  if (!payload || typeof payload !== "object") {
    throw new WebApiError("invalid_response");
  }
  return payload as T;
}

export function getSession(): Promise<SessionData> {
  return request<SessionData>("/api/session");
}

export function getPlans(): Promise<{ plans: PlanLink[] }> {
  return request<{ plans: PlanLink[] }>("/api/plans");
}

export function requestVerificationCode(email: string): Promise<{ accepted: true }> {
  return request("/api/auth/request-code", { email });
}

export function verifyCode(code: string): Promise<VerifyResult> {
  return request("/api/auth/verify-code", { code });
}

export function logout(): Promise<{ loggedOut: true }> {
  return request("/api/logout", {});
}

export function sendMessage(
  text: string,
  conversationId?: string,
): Promise<{
  conversationId: string;
  text: string;
  sources: ChatSource[];
  plans?: PlanLink[];
}> {
  return request("/api/chat", {
    text,
    ...(conversationId ? { conversationId } : {}),
  });
}

export function sendVoice(
  audio: RecordedAudio,
  signal?: AbortSignal,
  conversationId?: string,
): Promise<{
  conversationId: string;
  text: string;
  sources: ChatSource[];
  transcript: string;
  transcriptionModel: string;
  voiceNote?: VoiceNote;
}> {
  return request("/api/voice-chat", {
    audioBase64: audio.base64,
    mimeType: audio.mimeType,
    durationSeconds: audio.durationSeconds,
    ...(conversationId ? { conversationId } : {}),
  }, signal);
}

export function sendImages(
  images: PreparedImage[],
  text: string,
  conversationId?: string,
): Promise<{
  conversationId: string;
  text: string;
  sources: ChatSource[];
  plans?: PlanLink[];
}> {
  return request("/api/image-chat", {
    images: images.map((image) => ({
      imageBase64: image.base64,
      mimeType: image.mimeType,
    })),
    ...(text.trim() ? { text: text.trim() } : {}),
    ...(conversationId ? { conversationId } : {}),
  });
}

export function getConversations(): Promise<{ conversations: ConversationSummary[] }> {
  return request("/api/conversations");
}

export function createConversation(): Promise<{ conversation: ConversationSummary }> {
  return request("/api/conversations", {});
}

export function getConversationMessages(conversationId: string): Promise<{
  conversation: ConversationSummary;
  messages: ConversationMessage[];
}> {
  return request(`/api/conversations/${encodeURIComponent(conversationId)}/messages`);
}

export function getMemoryStatus(): Promise<MemoryStatus> {
  return request("/api/memory");
}

export function enableMemory(): Promise<{ enabled: true }> {
  return request("/api/memory/enable", {});
}

export function disableMemory(): Promise<{ enabled: false }> {
  return request("/api/memory/disable", {});
}

export function createMemoryItem(
  category: MemoryCategory,
  content: string,
): Promise<MemoryItem> {
  return request("/api/memory/items", { category, content });
}

export function updateMemoryItem(
  id: string,
  category: MemoryCategory,
  content: string,
): Promise<MemoryItem> {
  return request(`/api/memory/items/${encodeURIComponent(id)}`, {
    category,
    content,
  }, undefined, "PATCH");
}

export function deleteMemoryItem(id: string): Promise<{ deleted: true }> {
  return request(`/api/memory/items/${encodeURIComponent(id)}`, {}, undefined, "DELETE");
}

export function clearMemory(): Promise<{ deleted: true; enabled: false }> {
  return request("/api/memory", {}, undefined, "DELETE");
}
