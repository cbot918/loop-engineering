import { promises as fs } from "node:fs";
import path from "node:path";
import type { ToolDef } from "./types.js";
import { runSandboxTests } from "../loop/verify.js";

export interface ToolContext {
  sandboxDir: string;
}

export type ToolImpl = (args: any, ctx: ToolContext) => Promise<string>;

// Minimal containment: keep every file op inside the sandbox.
// (At L4 this becomes a real permission gate + hooks; here it's a seed.)
function resolveInside(sandboxDir: string, p: string): string {
  const root = path.resolve(sandboxDir);
  const abs = path.resolve(root, p);
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error(`path escapes sandbox: ${p}`);
  }
  return abs;
}

// --- Tool schemas: these land in the model's context every request (Addy:
//     "each tool name, description, and schema is in the system prompt"). ---
export const toolDefs: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read a UTF-8 file inside the sandbox and return its contents.",
      parameters: {
        type: "object",
        properties: { path: { type: "string", description: "Path relative to the sandbox root" } },
        required: ["path"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Overwrite (or create) a file inside the sandbox with the given contents.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path relative to the sandbox root" },
          content: { type: "string", description: "The full new file contents" },
        },
        required: ["path", "content"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "edit_file",
      description: "Replace the first occurrence of old_string with new_string in a sandbox file.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path relative to the sandbox root" },
          old_string: { type: "string", description: "Exact text to find" },
          new_string: { type: "string", description: "Replacement text" },
        },
        required: ["path", "old_string", "new_string"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_tests",
      description: "Run the sandbox test suite (node --test) and return the raw output.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
];

// --- Tool implementations: our harness executes these; the model only names them. ---
export const toolImpls: Record<string, ToolImpl> = {
  async read_file(args, ctx) {
    const abs = resolveInside(ctx.sandboxDir, String(args.path));
    return await fs.readFile(abs, "utf8");
  },

  async write_file(args, ctx) {
    const abs = resolveInside(ctx.sandboxDir, String(args.path));
    const content = String(args.content);
    await fs.writeFile(abs, content, "utf8");
    return `wrote ${args.path} (${content.length} bytes)`;
  },

  async edit_file(args, ctx) {
    const abs = resolveInside(ctx.sandboxDir, String(args.path));
    const before = await fs.readFile(abs, "utf8");
    const oldStr = String(args.old_string);
    if (!before.includes(oldStr)) {
      return `Error: old_string not found in ${args.path}`;
    }
    const after = before.replace(oldStr, String(args.new_string));
    await fs.writeFile(abs, after, "utf8");
    return `edited ${args.path}`;
  },

  async run_tests(_args, ctx) {
    const { passed, output } = runSandboxTests(ctx.sandboxDir);
    return `tests ${passed ? "PASSED" : "FAILED"}\n\n${output}`;
  },
};
