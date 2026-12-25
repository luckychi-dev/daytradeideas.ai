export type AuthState = "active" | "verification_required" | "awaiting_otp" | "inactive";

export interface WebIdentity {
  interfaceKind: "web";
  externalUserId: string;
  displayName: string;
}

export interface ChatSource {
  sourceId: string;
  sourceTitle: string;
  sourceVersion: string;
  locator: string;
}

export interface ChatResponse {
  conversationId: string;
  text: string;
  sources: ChatSource[];
  plans?: PlanLink[];
}

export interface VoiceResponse extends ChatResponse {
  transcript: string;
  transcriptionModel: string;
}

export interface SupportResponse {
  text: string;
  sources: ChatSource[];
  plans: PlanLink[];
}

export interface ImageUpload {
  base64: string;
  mimeType: "image/jpeg" | "image/png";
}

export interface ImageInput {
  images: ImageUpload[];
  text?: string;
  conversationId?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export type MemoryCategory =
  | "preference"
  | "plan_setting"
  | "learning_goal"
  | "self_reported_habit";

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  origin: string;
  reviewAfter: string | null;
  updatedAt: string;
}

export interface MemoryStatus {
  settings: {
    enabled: boolean;
    consentVersion: string | null;
    consentedAt: string | null;
  };
  items: MemoryItem[];
}

export interface PlanLink {
  productId: number;
  name: string;
  price: number;
  currency: string;
  billingPeriod: string;
  billingInterval: number;
  purchaseUrl: string;
}

export interface VerifyResult {
  verified: true;
  active: boolean;
}

export interface WebBackendPort {
  authStatus(identity: WebIdentity): Promise<AuthState>;
  plans(): Promise<PlanLink[]>;
  requestCode(identity: WebIdentity, email: string): Promise<void>;
  verifyCode(identity: WebIdentity, code: string): Promise<VerifyResult>;
  unbind(identity: WebIdentity): Promise<void>;
  chat(
    identity: WebIdentity,
    text: string,
    requestId: string,
    conversationId?: string,
  ): Promise<ChatResponse>;
  chatVoice(
    identity: WebIdentity,
    audioBase64: string,
    mimeType: string,
    durationSeconds: number,
    requestId: string,
    conversationId?: string,
  ): Promise<VoiceResponse>;
  chatImage(
    identity: WebIdentity,
    image: ImageInput,
    requestId: string,
  ): Promise<ChatResponse>;
  supportChat(identity: WebIdentity, text: string, requestId: string): Promise<SupportResponse>;
  listConversations(identity: WebIdentity): Promise<ConversationSummary[]>;
  createConversation(identity: WebIdentity): Promise<ConversationSummary>;
  conversationHistory(
    identity: WebIdentity,
    conversationId: string,
  ): Promise<{ conversation: ConversationSummary; messages: ConversationMessage[] }>;
  memoryStatus(identity: WebIdentity): Promise<MemoryStatus>;
  enableMemory(identity: WebIdentity): Promise<void>;
  disableMemory(identity: WebIdentity): Promise<void>;
  createMemoryItem(
    identity: WebIdentity,
    input: { category: MemoryCategory; content: string },
  ): Promise<MemoryItem>;
  updateMemoryItem(
    identity: WebIdentity,
    id: string,
    input: { category: MemoryCategory; content: string },
  ): Promise<MemoryItem>;
  deleteMemoryItem(identity: WebIdentity, id: string): Promise<void>;
  clearMemory(identity: WebIdentity): Promise<void>;
}

export class BackendApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
  }
}
