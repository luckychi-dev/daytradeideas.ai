import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { activeIdentity } from "./active-identity.js";
import { sendFailure } from "./route-error.js";
import type { WebRouteDependencies } from "./route-dependencies.js";

const category = z.enum(["preference", "plan_setting", "learning_goal", "self_reported_habit"]);
const itemBody = z.object({
  category,
  content: z.string().trim().min(1).max(1000),
});
const itemParams = z.object({ id: z.string().uuid() });

export async function registerWebMemoryRoutes(
  app: FastifyInstance,
  dependencies: WebRouteDependencies,
): Promise<void> {
  app.get("/api/memory", async (request, reply) => {
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      return await dependencies.backend.memoryStatus(identity);
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/memory/enable", async (request, reply) => {
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      await dependencies.backend.enableMemory(identity);
      return { enabled: true };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/memory/disable", async (request, reply) => {
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      await dependencies.backend.disableMemory(identity);
      return { enabled: false };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.post("/api/memory/items", async (request, reply) => {
    const parsed = itemBody.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_memory" });
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      return await dependencies.backend.createMemoryItem(identity, parsed.data);
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.patch("/api/memory/items/:id", async (request, reply) => {
    const params = itemParams.safeParse(request.params);
    const body = itemBody.safeParse(request.body);
    if (!params.success || !body.success) {
      return reply.code(400).send({ error: "invalid_memory" });
    }
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      return await dependencies.backend.updateMemoryItem(
        identity,
        params.data.id,
        body.data,
      );
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.delete("/api/memory/items/:id", async (request, reply) => {
    const params = itemParams.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: "invalid_memory" });
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      await dependencies.backend.deleteMemoryItem(identity, params.data.id);
      return { deleted: true };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });

  app.delete("/api/memory", async (request, reply) => {
    try {
      const identity = await activeIdentity(dependencies, request.headers.cookie, reply);
      await dependencies.backend.clearMemory(identity);
      return { deleted: true, enabled: false };
    } catch (error) {
      return sendFailure(reply, error);
    }
  });
}
