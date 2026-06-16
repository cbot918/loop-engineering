import { runSandboxTests } from "./verify.js";
import { runHarness } from "../harness/runHarness.js";
import { buildSystemPrompt } from "../harness/systemPrompt.js";
import { MAX_ITERATIONS, SANDBOX_DIR, TARGET_FILE, TEST_FILE } from "../config.js";
import type { Mode } from "../model.js";

// ★ THE OUTER LOOP (loop engineering) ★
//   discover -> act (run the harness) -> verify -> decide stop -> iterate
// The harness (inner loop) makes the model DO things; this outer loop makes the
// whole thing run-verify-and-repeat until a verifiable goal is met.
export async function runLoop(mode: Mode): Promise<void> {
  const ctx: { sandboxDir: string } = { sandboxDir: SANDBOX_DIR };
  const systemPrompt = await buildSystemPrompt();

  console.log(`\n=== Loop-engineering lab — mode: ${mode} ===`);

  for (let iter = 1; iter <= MAX_ITERATIONS; iter++) {
    console.log(`\n──────── iteration ${iter}/${MAX_ITERATIONS} ────────`);

    // 1) DISCOVER — the independent verifier reads the current state of the world.
    const before = runSandboxTests(SANDBOX_DIR);
    console.log(`🔎 verify(before): ${before.passed ? "GREEN ✅" : "RED ❌"}`);
    if (before.passed) {
      console.log(`\n🎉 Nothing to do — tests already pass.\n`);
      return;
    }

    // 2) ACT — run the inner harness (the agent) once.
    const userPrompt = [
      `The tests are failing. Make them pass by fixing ${TARGET_FILE}.`,
      `Current output of ${TEST_FILE}:`,
      "```",
      before.output.slice(0, 2000),
      "```",
    ].join("\n");

    console.log(`🛠️  harness: running the agent…`);
    await runHarness(mode, systemPrompt, userPrompt, ctx, (line) => console.log(line));

    // 3) VERIFY — re-run the independent check. This (not the model) decides "done".
    const after = runSandboxTests(SANDBOX_DIR);
    console.log(`🔎 verify(after): ${after.passed ? "GREEN ✅" : "RED ❌"}`);

    // 4) STOP? — the verifiable stop condition (Addy's /goal).
    if (after.passed) {
      console.log(`\n🎉 All tests pass after ${iter} iteration(s). Loop terminating.\n`);
      return;
    }
  }

  console.log(`\n⛔ Reached MAX_ITERATIONS (${MAX_ITERATIONS}) without going green.\n`);
}
