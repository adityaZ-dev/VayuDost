import type { Content } from "@google/genai";

export function resolveGeminiApiKey(): string | null {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  ];
  for (const val of candidates) {
    const trimmed = val?.trim();
    if (trimmed && !trimmed.startsWith("your-")) {
      return trimmed;
    }
  }
  return null;
}

export function normalizeGeminiContents(
  rawMessages: ReadonlyArray<{
    role: "user" | "assistant" | "model";
    content: string;
  }>
): Content[] {
  const mapped = rawMessages
    .map((m) => ({
      role: (m.role === "user" ? "user" : "model") as "user" | "model",
      text: m.content.trim(),
    }))
    .filter((m) => m.text.length > 0);

  // Drop any leading model/assistant turns so conversation starts with user
  const firstUserIdx = mapped.findIndex((m) => m.role === "user");
  if (firstUserIdx === -1) return [];

  const sliced = mapped.slice(firstUserIdx);
  const merged: Content[] = [];
  for (const item of sliced) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === item.role && prev.parts) {
      prev.parts.push({ text: item.text });
    } else {
      merged.push({
        role: item.role,
        parts: [{ text: item.text }],
      });
    }
  }
  return merged;
}
