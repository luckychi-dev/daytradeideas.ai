import { z } from "zod";

const sourceSchema = z.object({
  sourceId: z.string(),
  sourceTitle: z.string(),
  sourceVersion: z.string(),
  locator: z.string(),
});

const planSchema = z.object({
  productId: z.number().int(),
  name: z.string(),
  price: z.number(),
  currency: z.string(),
  billingPeriod: z.string(),
  billingInterval: z.number().int(),
  purchaseUrl: z.string().url(),
});

export const authStatusSchema = z.object({
  state: z.enum(["active", "verification_required", "awaiting_otp", "inactive"]),
});

export const chatSchema = z.object({
  conversationId: z.string().uuid(),
  text: z.string().min(1),
  sources: z.array(sourceSchema),
});

export const voiceSchema = chatSchema.extend({
  transcript: z.string().min(1),
  transcriptionModel: z.string().min(1),
});

export const supportSchema = z.object({
  text: z.string().min(1),
  sources: z.array(sourceSchema),
  plans: z.array(planSchema),
});

export const verifySchema = z.object({
  verified: z.literal(true),
  active: z.boolean(),
});

export const plansSchema = z.object({
  plans: z.array(planSchema),
});

export const conversationSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  createdAt: z.string().datetime(),
  lastMessageAt: z.string().datetime(),
  messageCount: z.number().int().nonnegative(),
});

export const conversationListSchema = z.object({
  conversations: z.array(conversationSummarySchema),
});

export const conversationSchema = z.object({
  conversation: conversationSummarySchema,
});

export const conversationHistorySchema = z.object({
  conversation: conversationSummarySchema,
  messages: z.array(z.object({
    id: z.string().uuid(),
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1),
    createdAt: z.string().datetime(),
  })),
});

export const memoryItemSchema = z.object({
  id: z.string().uuid(),
  category: z.enum(["preference", "plan_setting", "learning_goal", "self_reported_habit"]),
  content: z.string().min(1),
  origin: z.string(),
  reviewAfter: z.string().nullable(),
  updatedAt: z.string().datetime(),
});

export const memoryStatusSchema = z.object({
  settings: z.object({
    enabled: z.boolean(),
    consentVersion: z.string().nullable(),
    consentedAt: z.string().datetime().nullable(),
  }),
  items: z.array(memoryItemSchema),
});
