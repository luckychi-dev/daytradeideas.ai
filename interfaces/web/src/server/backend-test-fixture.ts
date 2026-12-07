import type { WebBackendPort } from "./backend-client.js";

export const testConversationId = "00000000-0000-4000-8000-000000000001";

export function backend(overrides: Partial<WebBackendPort> = {}): WebBackendPort {
  return {
    authStatus: async () => "verification_required",
    plans: async () => [],
    requestCode: async () => {},
    verifyCode: async () => ({ verified: true, active: true }),
    unbind: async () => {},
    chat: async () => ({ conversationId: testConversationId, text: "answer", sources: [] }),
    chatVoice: async () => ({
      conversationId: testConversationId,
      text: "answer",
      sources: [],
      transcript: "question",
      transcriptionModel: "test",
    }),
    chatImage: async () => ({
      conversationId: testConversationId,
      text: "chart answer",
      sources: [],
    }),
    supportChat: async () => ({ text: "support", sources: [], plans: [] }),
    listConversations: async () => [],
    createConversation: async () => ({
      id: testConversationId,
      title: "New conversation",
      createdAt: "2026-12-07T00:00:00.000Z",
      lastMessageAt: "2026-12-07T00:00:00.000Z",
      messageCount: 0,
    }),
    conversationHistory: async () => ({
      conversation: {
        id: testConversationId,
        title: "New conversation",
        createdAt: "2026-12-07T00:00:00.000Z",
        lastMessageAt: "2026-12-07T00:00:00.000Z",
        messageCount: 0,
      },
      messages: [],
    }),
    memoryStatus: async () => ({
      settings: { enabled: false, consentVersion: null, consentedAt: null },
      items: [],
    }),
    enableMemory: async () => {},
    disableMemory: async () => {},
    createMemoryItem: async () => { throw new Error("unused"); },
    updateMemoryItem: async () => { throw new Error("unused"); },
    deleteMemoryItem: async () => {},
    clearMemory: async () => {},
    ...overrides,
  };
}
