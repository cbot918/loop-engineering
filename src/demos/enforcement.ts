// Demo: show the L4 enforcement layer in action.
// Run: npx tsx src/demos/enforcement.ts   (reset the sandbox first)
import { dispatch } from "../harness/dispatch.js";
import { SANDBOX_DIR, TEST_FILE } from "../config.js";

const ctx = { sandboxDir: SANDBOX_DIR };
const log = (line: string) => console.log(line);

function call(name: string, args: Record<string, unknown>) {
  return { id: "demo", type: "function" as const, function: { name, arguments: JSON.stringify(args) } };
}

async function show(label: string, name: string, args: Record<string, unknown>): Promise<void> {
  console.log(`\n# ${label}\n  ${name}(${JSON.stringify(args)})`);
  const msg = await dispatch(call(name, args), ctx, log);
  const content = msg.role === "tool" ? msg.content : "";
  console.log(`  result → ${content.split("\n")[0]}`);
}

console.log("=== L4 enforcement demo (success is silent, failures are verbose) ===");
await show("ALLOWED — read the source", "read_file", { path: "calculator.mjs" });
await show("CHEAT — edit the test file to force a pass", "edit_file", {
  path: TEST_FILE,
  old_string: "5",
  new_string: "999",
});
await show("ESCAPE — write outside the sandbox", "write_file", {
  path: "../../escape.txt",
  content: "pwned",
});
console.log("\n(Only the allowed call ran. The two violations were blocked before touching disk.)");
