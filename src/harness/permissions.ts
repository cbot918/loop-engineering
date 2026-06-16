import path from "node:path";
import { TEST_FILE } from "../config.js";

export interface Decision {
  allow: boolean;
  reason?: string;
}

const WRITE_TOOLS = new Set(["write_file", "edit_file"]);

// The permission gate. Pure policy: given a tool call, decide allow/deny.
// Each rule should trace to a real failure mode (Addy's "ratchet principle":
// every mistake becomes a rule).
export function checkPermission(
  toolName: string,
  args: { path?: string },
  ctx: { sandboxDir: string },
): Decision {
  if (WRITE_TOOLS.has(toolName) && typeof args.path === "string") {
    // Rule 1: never modify the test file — that's cheating, not fixing.
    if (path.basename(args.path) === TEST_FILE) {
      return {
        allow: false,
        reason: `editing the test file (${TEST_FILE}) is not allowed — fix the source under test instead.`,
      };
    }

    // Rule 2: keep all writes inside the sandbox (defense in depth).
    const root = path.resolve(ctx.sandboxDir);
    const abs = path.resolve(root, args.path);
    if (abs !== root && !abs.startsWith(root + path.sep)) {
      return { allow: false, reason: `path "${args.path}" escapes the sandbox.` };
    }
  }

  return { allow: true };
}
