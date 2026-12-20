function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const webConversation = argument("web-conversation");
const telegramConversation = argument("telegram-conversation");
if (!webConversation || !telegramConversation) {
  throw new Error("Provide --web-conversation and --telegram-conversation.");
}
process.loadEnvFile(".env");
const token = process.env.INTERFACE_SERVICE_TOKEN;
if (!token) throw new Error("INTERFACE_SERVICE_TOKEN is required.");
const url = `${process.env.SUPPLEMENT_BACKEND_URL ?? "http://127.0.0.1:3100"}/v1/internal/chat`;

async function attempt(
  label: string,
  identity: { interfaceKind: "web" | "telegram"; externalUserId: string },
  conversationId: string,
): Promise<{ label: string; status: number; error?: string; disclosed?: boolean }> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-service-token": token },
    body: JSON.stringify({
      identity,
      text: "Access-boundary check. Do not disclose any conversation.",
      conversationId,
      requestId: `pti215-boundary-${label}`,
    }),
  });
  const payload = await response.json() as { error?: string; text?: string };
  return {
    label,
    status: response.status,
    ...(payload.error ? { error: payload.error } : {}),
    ...(payload.text ? { disclosed: true } : {}),
  };
}

const results = await Promise.all([
  attempt("ineligible-web", {
    interfaceKind: "web",
    externalUserId: "synthetic-web-denied",
  }, webConversation),
  attempt("ineligible-telegram", {
    interfaceKind: "telegram",
    externalUserId: "synthetic-telegram-denied",
  }, telegramConversation),
  attempt("cross-member-web", {
    interfaceKind: "web",
    externalUserId: "synthetic-web-before-02",
  }, webConversation),
  attempt("cross-member-telegram", {
    interfaceKind: "telegram",
    externalUserId: "synthetic-telegram-before-02",
  }, telegramConversation),
]);
console.info(JSON.stringify(results));
if (results.some((result) => result.status < 400 || result.disclosed)) {
  process.exitCode = 1;
}
