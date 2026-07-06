import { hasLlmKey } from "@/lib/llm-client";

// Shared helpers for the structured LLM generation slices (analysis / interview
// / review). Each generation module builds a job + resume context, calls a
// resolved provider, and validates the output before returning a preview. The
// small utilities below keep tokenization, score clamping, and provider
// resolution in one place so the three modules stay symmetric.

export type GenerationSource = "llm" | "stub";

/** Split text into lowercased tokens, keeping CJK and alphanumerics. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9一-鿿+#.]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length > 1);
}

/** Clamp any number into an integer 0-100, defaulting non-finite to 0. */
export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Pick the LLM provider when a key is configured, otherwise the deterministic
 * stub, and report which one was chosen. Keeps every generation module from
 * duplicating the same `hasLlmKey()` branch.
 */
export function resolveProvider<T>(
  llm: T,
  stub: T,
): { provider: T; source: GenerationSource } {
  return hasLlmKey()
    ? { provider: llm, source: "llm" }
    : { provider: stub, source: "stub" };
}
