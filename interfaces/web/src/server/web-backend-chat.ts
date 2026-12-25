import type {
  AuthState,
  ChatResponse,
  ImageInput,
  PlanLink,
  SupportResponse,
  VerifyResult,
  VoiceResponse,
  WebIdentity,
} from "./backend-client.js";
import {
  authStatusSchema,
  chatSchema,
  plansSchema,
  supportSchema,
  verifySchema,
  voiceSchema,
} from "./backend-schemas.js";
import type { BackendTransport } from "./backend-transport.js";

export async function authStatus(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<AuthState> {
  const response = await transport.request("/v1/internal/auth/status", { identity });
  return authStatusSchema.parse(await response.json()).state;
}

export async function plans(transport: BackendTransport): Promise<PlanLink[]> {
  const response = await transport.request("/v1/internal/plans", {});
  return plansSchema.parse(await response.json()).plans;
}

export async function requestCode(
  transport: BackendTransport,
  identity: WebIdentity,
  email: string,
): Promise<void> {
  await transport.request("/v1/internal/auth/request-code", { identity, email });
}

export async function verifyCode(
  transport: BackendTransport,
  identity: WebIdentity,
  code: string,
): Promise<VerifyResult> {
  const response = await transport.request("/v1/internal/auth/verify-code", { identity, code });
  const result = verifySchema.parse(await response.json());
  return { verified: result.verified, active: result.active };
}

export async function unbind(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<void> {
  await transport.request("/v1/internal/unbind", { identity });
}

export async function chat(
  transport: BackendTransport,
  identity: WebIdentity,
  text: string,
  requestId: string,
  conversationId?: string,
): Promise<ChatResponse> {
  const response = await transport.request("/v1/internal/chat", {
    identity,
    text,
    requestId,
    ...(conversationId ? { conversationId } : {}),
  });
  return chatSchema.parse(await response.json());
}

export async function chatVoice(
  transport: BackendTransport,
  identity: WebIdentity,
  audioBase64: string,
  mimeType: string,
  durationSeconds: number,
  requestId: string,
  conversationId?: string,
): Promise<VoiceResponse> {
  const response = await transport.request("/v1/internal/voice-chat", {
    identity,
    audioBase64,
    mimeType,
    durationSeconds,
    requestId,
    ...(conversationId ? { conversationId } : {}),
  });
  return voiceSchema.parse(await response.json());
}

export async function chatImage(
  transport: BackendTransport,
  identity: WebIdentity,
  image: ImageInput,
  requestId: string,
): Promise<ChatResponse> {
  const response = await transport.request("/v1/internal/image-chat", {
    identity,
    images: image.images.map((upload) => ({
      imageBase64: upload.base64,
      mimeType: upload.mimeType,
    })),
    ...(image.text ? { text: image.text } : {}),
    ...(image.conversationId ? { conversationId: image.conversationId } : {}),
    requestId,
  });
  return chatSchema.parse(await response.json());
}

export async function supportChat(
  transport: BackendTransport,
  identity: WebIdentity,
  text: string,
  requestId: string,
): Promise<SupportResponse> {
  const response = await transport.request("/v1/internal/support-chat", {
    identity,
    text,
    requestId,
  });
  return supportSchema.parse(await response.json());
}
