// The minimal OpenAI-compatible chat shapes our hand-built harness speaks.
// (We deliberately model these ourselves instead of leaning on the SDK types,
//  so every field that flows through the loop is visible.)

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string }; // arguments is a JSON string
}

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface ToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>; // JSON Schema
  };
}

// What the model layer returns each turn — normalized across mock + live.
export interface Completion {
  content: string | null;
  tool_calls?: ToolCall[];
  finish_reason: "stop" | "tool_calls";
}

// Why we're calling the model: the generator that does the work, or the
// independent evaluator that reviews it (L5 generator/evaluator split).
export type Purpose = "generate" | "evaluate";
