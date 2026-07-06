// Minimal OpenAI-compatible chat client. Uses native fetch so no SDK
// dependency is added. Reads configuration from the server environment only —
// LLM_API_KEY must never reach the client bundle.
//
// Any provider exposing an OpenAI-style POST /chat/completions endpoint works
// by setting LLM_BASE_URL, LLM_MODEL, and LLM_API_KEY.

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";
const DEFAULT_TIMEOUT_MS = 30_000;

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmError";
  }
}

/** True when an API key is configured, so callers can fall back to a stub. */
export function hasLlmKey(): boolean {
  return Boolean(process.env.LLM_API_KEY && process.env.LLM_API_KEY.trim());
}

function baseUrl(): string {
  const raw = process.env.LLM_BASE_URL?.trim();
  return (raw && raw.replace(/\/$/, "")) || DEFAULT_BASE_URL;
}

function model(): string {
  return process.env.LLM_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Call the chat completion endpoint and return the raw assistant message text.
 * Forces JSON output via response_format so callers can parse structured data.
 * Throws LlmError on any transport, status, or shape failure.
 */
export async function chatJson(messages: LlmMessage[]): Promise<string> {
  const key = process.env.LLM_API_KEY?.trim();
  if (!key) {
    throw new LlmError("未配置 LLM_API_KEY");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: model(),
        messages,
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    throw new LlmError(
      error instanceof Error && error.name === "AbortError"
        ? "LLM 请求超时"
        : "LLM 请求失败",
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new LlmError(`LLM 返回错误状态 ${response.status}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new LlmError("LLM 响应不是合法 JSON");
  }

  const content = (payload as {
    choices?: { message?: { content?: unknown } }[];
  }).choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new LlmError("LLM 响应缺少内容");
  }

  return content;
}
