import type { ChatMessage, ToolCall } from "./types.js";
import { toolImpls, type ToolContext } from "./tools.js";
import { postToolUse, preToolUse, type HookContext } from "./hooks.js";

// Execute one tool call and turn it into a `role: "tool"` message to feed back.
// This is the single choke point where enforcement happens:
//   parse args -> preToolUse gate -> execute -> postToolUse observe.
export async function dispatch(
  call: ToolCall,
  ctx: ToolContext,
  log: (line: string) => void,
): Promise<ChatMessage> {
  const name = call.function.name;
  const hookCtx: HookContext = { sandboxDir: ctx.sandboxDir, log };

  let args: any;
  try {
    args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
  } catch {
    return reply(call.id, `Error: tool arguments were not valid JSON`);
  }

  // ENFORCEMENT — preToolUse gate. A denial never executes; its reason is fed
  // back to the model as the tool result so it can self-correct.
  const decision = preToolUse(name, args, hookCtx);
  if (!decision.allow) {
    return reply(call.id, `BLOCKED by harness: ${decision.reason}`);
  }

  const impl = toolImpls[name];
  let result: string;
  if (!impl) {
    result = `Error: unknown tool "${name}"`;
  } else {
    try {
      result = await impl(args, ctx);
    } catch (err) {
      result = `Error: ${(err as Error).message}`;
    }
  }

  postToolUse(name, args, result, hookCtx);
  return reply(call.id, result);
}

function reply(toolCallId: string, content: string): ChatMessage {
  return { role: "tool", tool_call_id: toolCallId, content };
}
