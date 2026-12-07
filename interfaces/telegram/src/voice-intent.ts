export function wantsVoiceReply(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return false;
  return [
    /\b(?:send|reply|respond|answer|leave|record|make|give)\b.*\b(?:voice|audio)\b/,
    /\b(?:can|could|would)\s+you\s+(?:please\s+)?(?:send|reply|respond|answer|speak|talk|record|leave|make|give)\b.*\b(?:voice|audio)\b/,
    /\b(?:reply|respond|answer|speak|talk)\b\s+(?:to me\s+)?(?:by|in)\s+(?:voice|audio)\b/,
    /\b(?:voice|audio)\s*(?:message|note|reply)\b.*\b(?:please|now)\b/,
  ].some((pattern) => pattern.test(normalized));
}
