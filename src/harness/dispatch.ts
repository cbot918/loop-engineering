import type { ChatMessage, ToolCall } from "./types.js";
import { toolImpls, type ToolContext } from "./tools.js";

// Execute one tool call and turn it into a `role: "tool"` message to feed back.
// This is the single choke point where, at L4, preToolUse / permission checks
// and postToolUse hooks will wrap the actual execution.
export async function dispatch(call: ToolCall, ctx: ToolContext): Promise<ChatMessage> {
  const impl = toolImpls[call.function.name];

  let result: string;
  if (!impl) {
    result = `Error: unknown tool "${call.function.name}"`;
  } else {
    try {
      const args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
      result = await impl(args, ctx);
    } catch (err) {
      result = `Error: ${(err as Error).message}`;
    }
  }

  return { role: "tool", tool_call_id: call.id, content: result };
}
