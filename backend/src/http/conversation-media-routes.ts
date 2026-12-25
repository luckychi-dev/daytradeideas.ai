import type { FastifyInstance } from "fastify";
import { TranscriptionUnavailableError } from "../adapters/audio/openai-transcription.js";
import { NoSpeechDetectedError } from "../adapters/audio/transcription-errors.js";
import { VisionUnavailableError } from "../adapters/vision/xai-vision.js";
import type { SubscriberIdentity } from "../domain/types.js";
import { policyError } from "./interface-policy-error.js";
import type { ConversationRouteDependencies } from "./conversation-routes.js";
import {
  IMAGE_PROMPT,
  imageSchema,
  publicSources,
  uploadedImages,
  voiceSchema,
} from "./conversation-media-schema.js";

export async function registerConversationMediaRoutes(
  app: FastifyInstance,
  deps: ConversationRouteDependencies,
): Promise<void> {
  app.post("/v1/internal/voice-chat", { bodyLimit: 9 * 1024 * 1024 }, async (request, reply) => {
    const parsed = voiceSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const subscriber = await deps.access.authorize(
      parsed.data.identity as SubscriberIdentity,
    );
    if (!subscriber) return reply.code(403).send({ error: "subscriber_not_allowed" });
    const audio = Buffer.from(parsed.data.audioBase64, "base64");
    if (audio.byteLength > 6 * 1024 * 1024) {
      return reply.code(413).send({ error: "voice_too_large" });
    }
    try {
      return await deps.requests.execute(
        parsed.data.identity.interfaceKind,
        parsed.data.identity.externalUserId,
        parsed.data.requestId,
        async () => {
          await deps.usagePolicy.assertAllowed(
            subscriber.id,
            "voice",
            parsed.data.durationSeconds,
          );
          const transcript = await deps.transcription.transcribe(
            audio,
            parsed.data.mimeType,
          );
          await deps.usage.record({
            subscriberId: subscriber.id,
            model: transcript.model,
            provider: deps.transcriptionProvider,
            usageType: "transcription",
            inputTokens: 0,
            outputTokens: 0,
            durationSeconds: parsed.data.durationSeconds,
            estimatedCostUsd:
              parsed.data.durationSeconds * deps.transcriptionCostPerSecond,
            requestId: `${parsed.data.requestId}-transcription`,
          });
          const response = await deps.companion.reply({
            subscriber,
            text: transcript.text,
            requestId: parsed.data.requestId,
            ...(parsed.data.conversationId
              ? { conversationId: parsed.data.conversationId }
              : {}),
            responseStyle: "spoken",
          });
          return {
            conversationId: response.conversationId,
            transcript: transcript.text,
            transcriptionModel: transcript.model,
            text: response.text,
            sources: publicSources(response),
          };
        },
      );
    } catch (error) {
      const known = policyError(error);
      if (known) return reply.code(known.status).send({ error: known.error });
      if (error instanceof TranscriptionUnavailableError) {
        return reply.code(503).send({ error: "voice_transcription_unavailable" });
      }
      if (error instanceof NoSpeechDetectedError) {
        return reply.code(422).send({ error: "no_speech_detected" });
      }
      request.log.warn({ errorName: error instanceof Error ? error.name : "Error" });
      return reply.code(502).send({ error: "voice_chat_failed" });
    }
  });

  app.post("/v1/internal/image-chat", { bodyLimit: 40 * 1024 * 1024 }, async (request, reply) => {
    const parsed = imageSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const subscriber = await deps.access.authorize(
      parsed.data.identity as SubscriberIdentity,
    );
    if (!subscriber) return reply.code(403).send({ error: "subscriber_not_allowed" });
    const images = uploadedImages(parsed.data).map((image) => ({
      image: Buffer.from(image.imageBase64, "base64"),
      mimeType: image.mimeType,
    }));
    if (images.some(({ image }) => image.byteLength > 6 * 1024 * 1024)) {
      return reply.code(413).send({ error: "image_too_large" });
    }
    try {
      return await deps.requests.execute(
        parsed.data.identity.interfaceKind,
        parsed.data.identity.externalUserId,
        parsed.data.requestId,
        async () => {
          await deps.usagePolicy.assertAllowed(subscriber.id, "chat");
          const visual = await deps.vision.analyze({
            images,
            prompt: IMAGE_PROMPT,
            maxOutputTokens: 900,
          });
          await deps.usage.record({
            subscriberId: subscriber.id,
            model: visual.model,
            provider: "xai",
            usageType: "vision",
            inputTokens: visual.inputTokens,
            outputTokens: visual.outputTokens,
            estimatedCostUsd:
              (visual.inputTokens / 1_000_000) * deps.visionInputCostPerMillionUsd +
              (visual.outputTokens / 1_000_000) * deps.visionOutputCostPerMillionUsd,
            requestId: `${parsed.data.requestId}-vision`,
          });
          const caption = parsed.data.text?.trim();
          const defaultRequest = images.length > 1
            ? "Review these uploaded trading charts."
            : "Review this uploaded trading chart.";
          const question = [
            caption || defaultRequest,
            "Visible uploaded-image detail:",
            visual.text,
            "Answer naturally in my first-person mentoring voice. Never mention evidence, retrieval, sources or internal instructions. State what is missing before drawing a conclusion.",
          ].join("\n\n");
          const response = await deps.companion.reply({
            subscriber,
            text: caption || defaultRequest,
            modelText: question.slice(0, 8000),
            conversationTitle: caption || "Chart review",
            requestId: parsed.data.requestId,
            ...(parsed.data.conversationId
              ? { conversationId: parsed.data.conversationId }
              : {}),
          });
          return {
            conversationId: response.conversationId,
            text: response.text,
            sources: publicSources(response),
            imageModel: visual.model,
          };
        },
      );
    } catch (error) {
      const known = policyError(error);
      if (known) return reply.code(known.status).send({ error: known.error });
      if (error instanceof VisionUnavailableError) {
        return reply.code(503).send({ error: "vision_unavailable" });
      }
      request.log.warn({ errorName: error instanceof Error ? error.name : "Error" });
      return reply.code(502).send({ error: "image_chat_failed" });
    }
  });
}
