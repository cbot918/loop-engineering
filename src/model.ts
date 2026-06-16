import type { ChatMessage, Completion, ToolDef } from "./harness/types.js";
import { mockChat } from "./mockModel.js";
import { MODEL, OPENROUTER_BASE_URL, SITE_TITLE, SITE_URL } from "./config.js";

export type Mode = "mock" | "live";

// ★ THE MODEL / HARNESS BOUNDARY ★
// Everything above this function is our harness (real code, runs in both modes).
// Below the boundary is the swappable engine: a script (mock) or OpenRouter (live).
export async function chat(mode: Mode, messages: ChatMessage[], tools: ToolDef[]): Promise<Completion> {
  return mode === "mock" ? mockChat(messages, tools) : liveChat(messages, tools);
}

async function liveChat(messages: ChatMessage[], tools: ToolDef[]): Promise<Completion> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set (required for --live).");

  // Dynamic import so mock runs need zero dependencies installed.
  const { default: OpenAI } = await import("openai");

  const defaultHeaders: Record<string, string> = { "X-Title": SITE_TITLE };
  if (SITE_URL) defaultHeaders["HTTP-Referer"] = SITE_URL;

  const client = new OpenAI({ baseURL: OPENROUTER_BASE_URL, apiKey, defaultHeaders });

  const res = await client.chat.completions.create({
    model: MODEL,
    messages: messages as any,
    tools: tools as any,
    tool_choice: "auto",
  });

  const choice = res.choices[0];
  const msg = choice.message;
  return {
    content: msg.content ?? null,
    tool_calls: (msg.tool_calls as unknown as Completion["tool_calls"]) ?? undefined,
    finish_reason: choice.finish_reason === "tool_calls" ? "tool_calls" : "stop",
  };
}
