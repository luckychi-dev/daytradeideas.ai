import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { activeIdentity } from "./active-identity.js";
import { registerWebAuthRoutes } from "./auth-routes.js";
import { registerWebConversationRoutes } from "./conversation-routes.js";
import { registerWebMemoryRoutes } from "./memory-routes.js";
import { sendFailure } from "./route-error.js";
import type { WebRouteDependencies } from "./route-dependencies.js";
import { sessionFor } from "./route-session.js";

const chatSchema = z.object({
  text: z.string().trim().min(1).max(8000),
  conversationId: z.string().uuid().optional(),
});
const voiceSchema = z.object({
  audioBase64: z.string().min(1).max(9_000_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),
  mimeType: z.enum([
    "audio/ogg",
    "audio/mpeg",
    "audio/mp4",
    "audio/m4a",
    "audio/wav",
    "audio/x-wav",
    "audio/webm",
    "audio/opus",
  ]),
  durationSeconds: z.number().int().positive().max(600),
  conversationId: z.string().uuid().optional(),
});
const imageUploadSchema = z.object({
  imageBase64: z.string().min(1).max(9_000_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),
  mimeType: z.enum(["image/jpeg", "image/png"]),
});
const imageSchema = z.object({
  images: z.array(imageUploadSchema).min(1).max(4).optional(),
  imageBase64: imageUploadSchema.shape.imageBase64.optional(),
  mimeType: imageUploadSchema.shape.mimeType.optional(),
  text: z.string().trim().max(8000).optional(),
  conversationId: z.string().uuid().optional(),
}).superRefine((value, context) => {
  if (!value.images && !(value.imageBase64 && value.mimeType)) {
    context.addIssue({
      code: "custom",
      path: ["images"],
      message: "At least one image is required.",
    });
  }
});

export async function registerWebRoutes(
  app: FastifyInstance,
  dependencies: WebRouteDependencies,
): Promise<void> {
  await registerWebAuthRoutes(app, dependencies);

  app.get("/api/session", async (request, reply) => {
    const identity = sessionFor(
      dependencies.sessionSecret,
      dependencies.secureCookie,
      request.headers.cookie,
      reply,
    );
    try {
      return {
        state: await dependencies.backend.authStatus(identity),
        telegramBotUrl: dependencies.telegramBotUrl,
      };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.get("/api/plans", async (_request, reply) => {
    try {
      return { plans: await dependencies.backend.plans() };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/chat", async (request, reply) => {
    const body = chatSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: "invalid_message" });
    const identity = sessionFor(
      dependencies.sessionSecret,
      dependencies.secureCookie,
      request.headers.cookie,
      reply,
    );
    try {
      const requestId = randomUUID();
      const state = await dependencies.backend.authStatus(identity);
      return state === "active"
        ? await dependencies.backend.chat(
            identity,
            body.data.text,
            requestId,
            body.data.conversationId,
          )
        : await dependencies.backend.supportChat(identity, body.data.text, requestId);
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/voice-chat", { bodyLimit: 9 * 1024 * 1024 }, async (request, reply) => {
    const body = voiceSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: "invalid_voice" });
    try {
      const identity = await activeIdentity(
        dependencies,
        request.headers.cookie,
        reply,
      );
      const response = await dependencies.backend.chatVoice(
        identity,
        body.data.audioBase64,
        body.data.mimeType,
        body.data.durationSeconds,
        randomUUID(),
        body.data.conversationId,
      );
      try {
        const voiceNote = await dependencies.speech.synthesize(
          identity,
          response.text,
          randomUUID(),
        );
        return { ...response, voiceNote };
      } catch (error) {
        request.log.warn({
          errorName: error instanceof Error ? error.name : "Error",
        }, "Voice output unavailable; returning text reply.");
        return response;
      }
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/image-chat", { bodyLimit: 40 * 1024 * 1024 }, async (request, reply) => {
    const body = imageSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: "invalid_image" });
    try {
      const identity = await activeIdentity(
        dependencies,
        request.headers.cookie,
        reply,
      );
      const images = body.data.images ?? [{
        imageBase64: body.data.imageBase64!,
        mimeType: body.data.mimeType!,
      }];
      return await dependencies.backend.chatImage(identity, {
        images: images.map((image) => ({
          base64: image.imageBase64,
          mimeType: image.mimeType,
        })),
        ...(body.data.text ? { text: body.data.text } : {}),
        ...(body.data.conversationId
          ? { conversationId: body.data.conversationId }
          : {}),
      }, randomUUID());
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  await registerWebConversationRoutes(app, dependencies);
  await registerWebMemoryRoutes(app, dependencies);
}
