import type { ChatMessage, Completion, Purpose, ToolDef } from "./harness/types.js";
import { mockChat } from "./mockModel.js";
import { MODEL, OPENROUTER_BASE_URL, SITE_TITLE, SITE_URL } from "./config.js";

export type Mode = "mock" | "live";

// ★ THE MODEL / HARNESS BOUNDARY ★
// Everything above this function is our harness (real code, runs in both modes).
// Below the boundary is the swappable engine: a script (mock) or OpenRouter (live).
// `purpose` lets a single engine serve both the generator and the evaluator (L5).
export async function chat(
  mode: Mode,
  messages: ChatMessage[],
  tools: ToolDef[],
  purpose: Purpose = "generate",
): Promise<Completion> {
  return mode === "mock" ? mockChat(messages, tools, purpose) : liveChat(messages, tools);
}

async function liveChat(messages: ChatMessage[], tools: ToolDef[]): Promise<Completion> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not set — add it to .env (auto-loaded) or export it before running --live.",
    );
  }

  // Dynamic import so mock runs need zero dependencies installed.
  const { default: OpenAI } = await import("openai");

  const defaultHeaders: Record<string, string> = { "X-Title": SITE_TITLE };
  if (SITE_URL) defaultHeaders["HTTP-Referer"] = SITE_URL;

  const client = new OpenAI({ baseURL: OPENROUTER_BASE_URL, apiKey, defaultHeaders });

  const params: Record<string, unknown> = { model: MODEL, messages: messages as any };
  if (tools.length > 0) {
    // The evaluator calls with no tools (a plain judgement); the generator passes tools.
    params.tools = tools;
    params.tool_choice = "auto";
  }

  const res = await client.chat.completions.create(params as any);
  const choice = res.choices[0];
  const msg = choice.message;
  return {
    content: msg.content ?? null,
    tool_calls: (msg.tool_calls as unknown as Completion["tool_calls"]) ?? undefined,
    finish_reason: choice.finish_reason === "tool_calls" ? "tool_calls" : "stop",
  };
}
