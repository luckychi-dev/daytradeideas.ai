import { z } from "zod";

const csvIds = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  INTERFACE_SERVICE_TOKEN: z.string().min(24),
  ADMIN_API_TOKEN: z.string().min(32),
  DEEPSEEK_API_KEY: z.string().min(1),
  DEEPSEEK_BASE_URL: z.string().url().default("https://api.deepseek.com"),
  DEEPSEEK_MODEL: z.string().min(1).default("deepseek-flash"),
  DEEPSEEK_INPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(0.3),
  DEEPSEEK_OUTPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(1.2),
  MODEL_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().max(8000).default(1200),
  VOICE_TRANSCRIPTION_PROVIDER: z.enum(["xai", "openai"]).default("xai"),
  XAI_API_KEY: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(1).optional(),
  ),
  XAI_MANAGEMENT_KEY: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(1).optional(),
  ),
  XAI_MANAGEMENT_BASE_URL: z.string().url()
    .default("https://management-api.x.ai"),
  XAI_TEAM_ID: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(1).optional(),
  ),
  XAI_BASE_URL: z.string().url().default("https://api.x.ai/v1"),
  XAI_TRANSCRIBE_MODEL: z.string().min(1).default("grok-voice-transcribe-2.0"),
  XAI_STT_COST_PER_HOUR: z.coerce.number().nonnegative().default(0.1),
  XAI_VISION_MODEL: z.string().min(1).default("grok-4.7"),
  XAI_VISION_INPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(2),
  XAI_VISION_OUTPUT_COST_PER_MTOK: z.coerce.number().nonnegative().default(6),
  OPENAI_API_KEY: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(1).optional(),
  ),
  OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  OPENAI_TRANSCRIBE_MODEL: z.string().min(1).default("gpt-4o-mini-transcribe"),
  OPENAI_STT_COST_PER_MINUTE: z.coerce.number().nonnegative().default(0.003),
  VOICE_OUTPUT_PROVIDER: z.enum(["disabled", "chatterbox"]).default("disabled"),
  VOICE_ANSWER_MAX_WORDS: z.coerce.number().int().min(30).max(200).default(40),
  CHATTERBOX_TTS_CHUNK_SIZE: z.coerce.number().int().min(50).max(500).default(450),
  CHATTERBOX_BASE_URL: z.string().url()
    .default("https://voiceclone.altoret.com"),
  CHATTERBOX_PASSCODE: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().regex(/^\d{4}$/).optional(),
  ),
  CHATTERBOX_SESSION_COOKIE: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(1).optional(),
  ),
  CHATTERBOX_VOICE_MODE: z.enum(["clone", "predefined"]).default("clone"),
  CHATTERBOX_VOICE_ID: z.string().min(1).default("Jason Sen 01"),
  CHATTERBOX_TTS_TIMEOUT_MS: z.coerce.number().int().positive()
    .max(300_000).default(120_000),
  CHATTERBOX_TTS_COST_PER_1K_CHARS: z.coerce.number().nonnegative().default(0),
  WORDPRESS_BRIDGE_URL: z.string().url()
    .default("https://www.daytradeideas.co.uk/wp-json/dtiai/v1"),
  WORDPRESS_BRIDGE_SECRET: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(32).optional(),
  ),
  MCP_SERVER_URL: z.string().url()
    .default("https://api.ai.daytradeideas.co.uk/mcp"),
  MCP_AUTH_ISSUER: z.string().url()
    .default("https://api.ai.daytradeideas.co.uk"),
  MCP_ADMIN_EMAILS: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string()
      .transform((value) => value.split(",").map((email) => email.trim()).filter(Boolean))
      .pipe(z.array(z.string().email()).min(1))
      .optional(),
  ),
  MCP_ADMIN_PASSWORD: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(24).optional(),
  ),
  MCP_WEB_ADMIN_URL: z.string().url()
    .default("https://www.daytradeideas.co.uk/wp-admin/admin.php?page=dtiai-admin"),
  MCP_ICON_URL: z.string().url()
    .default("https://api.ai.daytradeideas.co.uk/mcp/icon.png"),
  TELEGRAM_ALLOWED_USER_IDS: csvIds,
  CONVERSATION_HISTORY_LIMIT: z.coerce.number().int().positive().max(100).default(20),
  KNOWLEDGE_RESULT_LIMIT: z.coerce.number().int().positive().max(20).default(8),
  KNOWLEDGE_VERSION: z.string().min(1).default("round2-final-acceptance-1.0"),
  KNOWLEDGE_TEST_COLLECTION: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().min(1).max(120).optional(),
  ),
  SUBSCRIPTION_RECONCILE_INTERVAL_MINUTES: z.coerce.number().int().min(5).default(30),
}).superRefine((config, context) => {
  if (config.KNOWLEDGE_TEST_COLLECTION && config.NODE_ENV !== "test") {
    context.addIssue({
      code: "custom",
      path: ["KNOWLEDGE_TEST_COLLECTION"],
      message: "Test collections require NODE_ENV=test.",
    });
  }
  if (config.VOICE_OUTPUT_PROVIDER !== "chatterbox") return;
  if (!config.CHATTERBOX_PASSCODE && !config.CHATTERBOX_SESSION_COOKIE) {
    context.addIssue({
      code: "custom",
      path: ["CHATTERBOX_PASSCODE"],
      message: "Set CHATTERBOX_PASSCODE or CHATTERBOX_SESSION_COOKIE.",
    });
  }
});

export type AppConfig = z.infer<typeof configSchema>;

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = configSchema.safeParse(environment);
  if (!parsed.success) {
    const summary = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${summary}`);
  }
  return parsed.data;
}
