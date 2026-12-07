import {
  PROMPT_VERSION,
  buildModelMessages,
  sanitizeMentorAnswer,
} from "./prompt.js";
import { ENGINE_VERSION, RULE_VERSION } from "../risk/constants.js";
import type { AnswerAuditRepository } from "./monitoring-ports.js";
import type { TradeAssessmentService } from "./trade-assessment-service.js";
import type { MemoryRepository } from "./memory-ports.js";
import type {
  ConversationRepository,
  KnowledgeRetriever,
  ModelProvider,
  UsageRepository,
} from "./ports.js";
import type { ChatReply, Subscriber } from "./types.js";
import { spokenAnswerMessages } from "./response-style.js";
import {
  correctVoiceCapabilityAnswer, voiceCapabilityMessages, VOICE_CAPABILITY_VERSION,
} from "./voice-capability.js";

export interface ChatInput {
  subscriber: Subscriber;
  text: string;
  requestId: string;
  conversationId?: string;
  conversationTitle?: string;
  modelText?: string;
  responseStyle?: "spoken" | undefined;
}

export interface CompanionOptions {
  historyLimit: number;
  knowledgeLimit: number;
  maxOutputTokens: number;
  provider?: string;
  inputCostPerMillionUsd?: number;
  outputCostPerMillionUsd?: number;
  knowledgeVersion?: string;
  voiceAnswerMaxWords?: number;
  voiceOutputEnabled?: boolean;
}

export class CompanionService {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly knowledge: KnowledgeRetriever,
    private readonly model: ModelProvider,
    private readonly usage: UsageRepository,
    private readonly options: CompanionOptions,
    private readonly audit?: AnswerAuditRepository,
    private readonly assessments?: TradeAssessmentService,
    private readonly memory?: MemoryRepository,
  ) {}

  async reply(input: ChatInput): Promise<ChatReply> {
    const startedAt = Date.now();
    const question = input.text.trim();
    if (!question) throw new Error("Message text is empty.");
    if (question.length > 8000) throw new Error("Message exceeds the 8,000-character limit.");
    const modelQuestion = input.modelText?.trim() || question;
    if (modelQuestion.length > 8000) {
      throw new Error("Message exceeds the 8,000-character limit.");
    }

    const sourcesPromise = this.knowledge.search(modelQuestion, this.options.knowledgeLimit);
    const memoryPromise = this.memory?.activeContext(input.subscriber.id).catch(() => null);
    const conversation = await this.conversations.loadRecent(
      input.subscriber.id,
      input.subscriber.interfaceKind,
      this.options.historyLimit,
      input.conversationId,
    );
    const userWrite = this.conversations.appendMessage(
      conversation.conversationId,
      input.subscriber.id,
      "user",
      question,
      {
        ...(modelQuestion !== question ? { modelContent: modelQuestion } : {}),
        ...(input.conversationTitle ? { title: input.conversationTitle } : { title: question }),
      },
    );

    const [assessment, memoryContext, sources] = await Promise.all([
      this.assessments
        ? this.assessments.analyze(modelQuestion, conversation.turns)
        : Promise.resolve(null),
      memoryPromise ?? Promise.resolve(null),
      sourcesPromise,
      userWrite,
    ]);
    let assessmentCostUsd = 0;
    if (assessment?.usage) {
      assessmentCostUsd =
        (assessment.usage.inputTokens / 1_000_000) *
          (this.options.inputCostPerMillionUsd ?? 0) +
        (assessment.usage.outputTokens / 1_000_000) *
          (this.options.outputCostPerMillionUsd ?? 0);
      await this.usage.record({
        subscriberId: input.subscriber.id,
        model: assessment.usage.model,
        provider: assessment.usage.provider,
        usageType: "assessment",
        inputTokens: assessment.usage.inputTokens,
        outputTokens: assessment.usage.outputTokens,
        estimatedCostUsd: assessmentCostUsd,
        requestId: `${input.requestId}-assessment`,
      });
    }
    const messages = voiceCapabilityMessages(buildModelMessages(
      modelQuestion,
      conversation.turns,
      sources,
      assessment?.context,
      memoryContext,
    ), this.options.voiceOutputEnabled);
    const result = await this.model.complete({
      messages: input.responseStyle === "spoken"
        ? spokenAnswerMessages(messages, this.options.voiceAnswerMaxWords ?? 40)
        : messages,
      maxOutputTokens: this.options.maxOutputTokens,
    });

    const sanitized = sanitizeMentorAnswer(result.text);
    const answer = this.options.voiceOutputEnabled === true
      ? correctVoiceCapabilityAnswer(sanitized) : sanitized;
    if (!answer) throw new Error("The model returned an empty answer.");

    const estimatedCostUsd =
      (result.inputTokens / 1_000_000) * (this.options.inputCostPerMillionUsd ?? 0) +
      (result.outputTokens / 1_000_000) * (this.options.outputCostPerMillionUsd ?? 0);
    await Promise.all([
      this.conversations.appendMessage(
        conversation.conversationId,
        input.subscriber.id,
        "assistant",
        answer,
      ),
      this.usage.record({
        subscriberId: input.subscriber.id,
        model: result.model,
        provider: this.options.provider ?? "deepseek",
        usageType: "chat",
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        estimatedCostUsd,
        requestId: input.requestId,
      }),
      this.audit?.record({
        subscriberId: input.subscriber.id,
        requestId: input.requestId,
        question,
        answer,
        model: result.model,
        provider: this.options.provider ?? "deepseek",
        sourceIds: sources.map((source) => source.id),
        promptVersion: this.options.voiceOutputEnabled === undefined
          ? PROMPT_VERSION : `${PROMPT_VERSION}/${VOICE_CAPABILITY_VERSION}`,
        knowledgeVersion: this.options.knowledgeVersion ?? "instruction-addendum-1.1",
        ruleEngineVersion: `${ENGINE_VERSION}/${RULE_VERSION}`,
        ...(assessment
          ? {
              ruleAssessment: assessment.assessment ?? { status: assessment.status },
            }
          : {}),
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        estimatedCostUsd: estimatedCostUsd + assessmentCostUsd,
        latencyMs: Date.now() - startedAt,
      }).catch(() => undefined) ?? Promise.resolve(),
    ]);

    return { conversationId: conversation.conversationId, text: answer, sources };
  }
}
