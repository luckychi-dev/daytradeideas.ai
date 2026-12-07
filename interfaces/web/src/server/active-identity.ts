import type { FastifyReply } from "fastify";
import {
  BackendApiError,
  type WebIdentity,
} from "./backend-client.js";
import { sessionFor } from "./route-session.js";

export async function activeIdentity(
  dependencies: {
    backend: { authStatus(identity: WebIdentity): Promise<string> };
    sessionSecret: string;
    secureCookie: boolean;
  },
  cookieHeader: string | undefined,
  reply: FastifyReply,
): Promise<WebIdentity> {
  const identity = sessionFor(
    dependencies.sessionSecret,
    dependencies.secureCookie,
    cookieHeader,
    reply,
  );
  if (await dependencies.backend.authStatus(identity) !== "active") {
    throw new BackendApiError(403, "subscriber_not_allowed");
  }
  return identity;
}
