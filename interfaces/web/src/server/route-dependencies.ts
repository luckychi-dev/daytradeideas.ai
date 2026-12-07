import type { WebBackendPort } from "./backend-client.js";
import type { AuthRateLimiterPort } from "./auth-rate-limit.js";
import type { WebSpeechPort } from "./speech-backend-client.js";

export interface WebRouteDependencies {
  backend: WebBackendPort;
  sessionSecret: string;
  secureCookie: boolean;
  telegramBotUrl: string;
  authLimiter: AuthRateLimiterPort;
  speech: WebSpeechPort;
}
