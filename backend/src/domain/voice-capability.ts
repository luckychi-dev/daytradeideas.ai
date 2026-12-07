import type { ModelMessage } from "./types.js";

export const VOICE_CAPABILITY_VERSION = "voice-capability-1";

const delivery = String.raw`(?:(?:send|generate|produce|record)(?: you)? (?:a |an |any )?(?:voice|audio)(?: messages?| notes?| repl(?:y|ies)| responses?| recordings?)?|(?:reply|respond|answer)(?: to you| you)? (?:by|with|in|using) (?:a |an )?(?:voice|audio)(?: messages?| notes?)?|speak (?:aloud|out loud))`;
const denial = String.raw`I(?: (?:cannot|can not|can['’]t)|(?: am|['’]m) (?:unable|not able) to) ${delivery}(?: here| in this chat| on this (?:platform|app|interface))?`;
const textOnly = String.raw`(?:I (?:work|operate|communicate|respond|reply|answer) (?:in text only|only in text|only with text|with text only|in written form)|I (?:can only|only) (?:respond|reply|answer|communicate|write|provide)(?: in| with)? (?:text|written)(?: replies| responses| messages| form)?|I(?:['’]m| am) (?:only )?(?:a )?text[- ](?:only|based)(?: (?:AI|assistant|mentor|model|bot))?|Text is how I work)`;
const reason = String.raw`(?: (?:because|as|since) I(?:['’]m| am) (?:only )?(?:a )?text[- ](?:only|based)(?: (?:AI|assistant|mentor|model|bot))?|\s*[—–-]\s*text[- ]only)?`;
const staleTail = String.raw`(?:,? and (?:that (?:hasn['’]t|has not) changed|that(?:['’]s| is) (?:the )?(?:honest|truthful) answer))?`;
const obsoleteClaim = new RegExp(
  String.raw`(^|[.!?]\s+|\n+)(?:(?:No|Sorry|Unfortunately|Actually|To be clear|As I said)[,:\s—–·-]+)*(?:${denial}|${textOnly})${reason}${staleTail}(?=[.!?;,]|$)`,
  "gi",
);
const confirmation = "Yes, I can reply by voice";

// Correct only standalone self-descriptions. Keep trading advice and qualified
// limitations (for example, sending from somebody else's account) intact.
export function correctVoiceCapabilityAnswer(answer: string): string {
  return answer.replace(obsoleteClaim, (_match, boundary: string) =>
    `${boundary}${confirmation}`)
    .replace(/(Yes, I can reply by voice[.!])(?:\s+Yes, I can reply by voice[.!])+/g, "$1")
    .trim();
}

export function voiceCapabilityMessages(
  messages: ModelMessage[],
  enabled: boolean | undefined,
): ModelMessage[] {
  if (enabled === undefined || messages.length === 0) return messages;
  const context = enabled
    ? `CURRENT AUDIO CAPABILITY: Voice replies are enabled in this deployment.
The delivery adapter can generate and send spoken voice notes and call replies.
Earlier assistant claims about being text-only or unable to send voice are
outdated errors, not facts. Correct them rather than defend or repeat them,
even if the user asks whether they still apply. If asked, briefly confirm that
voice replies are supported, then answer the current question. Never invent
a delivery failure; the adapter reports actual synthesis/delivery failures.
This capability changes no trading verdict, safeguard or missing-input requirement.`
    : `CURRENT AUDIO CAPABILITY: Voice replies are disabled in this deployment.
Continue helping in text. Do not promise spoken delivery or claim that audio
has been sent. Earlier assistant claims cannot enable unavailable capabilities.`;
  const current = enabled ? messages.map((message) => message.role === "assistant"
    ? { ...message, content: correctVoiceCapabilityAnswer(message.content) }
    : message) : messages;
  return [
    ...current.slice(0, -1),
    { role: "system", content: context },
    ...current.slice(-1),
  ];
}
