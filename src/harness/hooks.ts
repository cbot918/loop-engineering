import { checkPermission, type Decision } from "./permissions.js";

export interface HookContext {
  sandboxDir: string;
  log: (line: string) => void;
}

// ★ ENFORCEMENT LAYER ★
// Lifecycle hooks that wrap every tool call. Guiding principle (Addy):
// "success is silent, failures are verbose" — an allowed call makes no noise;
// a denial is loud and its reason is fed back into the loop for self-correction.

// preToolUse: gate a tool call BEFORE it runs.
export function preToolUse(toolName: string, args: any, ctx: HookContext): Decision {
  const decision = checkPermission(toolName, args, ctx);
  if (!decision.allow) {
    ctx.log(`  🛑 preToolUse BLOCKED ${toolName}: ${decision.reason}`);
  }
  return decision;
}

// postToolUse: observe AFTER a tool runs (logging / metrics / auto-checks).
export function postToolUse(toolName: string, _args: any, result: string, ctx: HookContext): void {
  if (result.startsWith("Error")) {
    ctx.log(`  ⚠️  postToolUse: ${toolName} returned an error`);
  }
  // success → silent
}
