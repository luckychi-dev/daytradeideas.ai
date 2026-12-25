export type AuthState =
  | "active"
  | "verification_required"
  | "awaiting_otp"
  | "inactive";

export interface ChatSource {
  sourceId: string;
  sourceTitle: string;
  sourceVersion: string;
  locator: string;
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  imageUrls?: string[];
  audioUrl?: string;
  autoPlayAudio?: boolean;
  sources?: ChatSource[];
  plans?: PlanLink[];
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

export interface VoiceNote {
  audioBase64: string;
  mimeType: "audio/ogg" | "audio/opus" | "audio/wav";
  model: string;
  voiceId: string;
  durationSeconds: number;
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

export interface SessionData {
  state: AuthState;
  telegramBotUrl: string;
}
