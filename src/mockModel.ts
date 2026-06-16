import type { ChatMessage, Completion, ToolDef } from "./harness/types.js";
import { TARGET_FILE } from "./config.js";

// A scripted "model": it ignores the prompt and walks a fixed plan.
// This lets the WHOLE harness + loop run with no API key and no cost —
// only the model's responses are faked. (Addy: "if you're not the model,
// you're the harness" — here the harness is 100% real.)

const FIXED_SOURCE = `// Fixed by the agent.
export function add(a, b) {
  return a + b;
}

export function multiply(a, b) {
  return a * b;
}

export function isEven(n) {
  return n % 2 === 0;
}
`;

function call(step: number, name: string, args: Record<string, unknown>): Completion {
  return {
    content: stepNarration(name),
    tool_calls: [
      { id: `call_${step}`, type: "function", function: { name, arguments: JSON.stringify(args) } },
    ],
    finish_reason: "tool_calls",
  };
}

function stepNarration(name: string): string {
  switch (name) {
    case "read_file":
      return "Let me read the source under test.";
    case "run_tests":
      return "Running the tests to see where we stand.";
    case "write_file":
      return "I see the bugs — rewriting the file with correct operators.";
    default:
      return "";
  }
}

export async function mockChat(messages: ChatMessage[], _tools: ToolDef[]): Promise<Completion> {
  // Step = how many assistant turns have already happened this harness run.
  const step = messages.filter((m) => m.role === "assistant").length;

  switch (step) {
    case 0:
      return call(step, "read_file", { path: TARGET_FILE });
    case 1:
      return call(step, "run_tests", {});
    case 2:
      return call(step, "write_file", { path: TARGET_FILE, content: FIXED_SOURCE });
    case 3:
      return call(step, "run_tests", {});
    default:
      return {
        content: "Fixed add / multiply / isEven; all tests should pass now.",
        finish_reason: "stop",
      };
  }
}
