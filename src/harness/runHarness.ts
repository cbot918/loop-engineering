import { chat, type Mode } from "../model.js";
import type { ChatMessage } from "./types.js";
import { toolDefs, type ToolContext } from "./tools.js";
import { dispatch } from "./dispatch.js";
import { MAX_INNER_TURNS } from "../config.js";

export interface HarnessResult {
  messages: ChatMessage[];
  turns: number;
}

// ★ THE INNER LOOP (the harness) ★
// This is the while-loop that turns a text model into an agent:
//   call the model with tools  ->  if it asks for tools, run them and feed the
//   results back  ->  repeat until it stops asking for tools.
// (Addy: "Agent = Model + Harness". This function is the Harness.)
export async function runHarness(
  mode: Mode,
  systemPrompt: string,
  userPrompt: string,
  ctx: ToolContext,
  log: (line: string) => void,
): Promise<HarnessResult> {
  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];

  let turn = 0;
  for (; turn < MAX_INNER_TURNS; turn++) {
    const completion = await chat(mode, messages, toolDefs);

    messages.push({
      role: "assistant",
      content: completion.content,
      tool_calls: completion.tool_calls,
    });

    if (completion.content) log(`  🤖 ${completion.content}`);

    const calls = completion.tool_calls ?? [];
    if (completion.finish_reason === "stop" || calls.length === 0) break;

    for (const call of calls) {
      const preview = (call.function.arguments ?? "").slice(0, 80);
      log(`  🔧 ${call.function.name}(${preview})`);
      const toolMsg = await dispatch(call, ctx, log);
      const content = toolMsg.role === "tool" ? toolMsg.content : "";
      log(`     ↳ ${firstLine(content)}`);
      messages.push(toolMsg);
    }
  }

  return { messages, turns: turn + 1 };
}

function firstLine(s: string): string {
  const line = s.split("\n").find((l) => l.trim().length > 0) ?? "";
  return line.length > 100 ? `${line.slice(0, 100)}…` : line;
}
