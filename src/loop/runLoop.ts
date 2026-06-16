import { runSandboxTests } from "./verify.js";
import { runHarness } from "../harness/runHarness.js";
import { buildSystemPrompt } from "../harness/systemPrompt.js";
import { loadState, recentMemory, saveState } from "./state.js";
import { MAX_ITERATIONS, MODEL, SANDBOX_DIR, TARGET_FILE, TEST_FILE } from "../config.js";
import type { ChatMessage } from "../harness/types.js";
import type { Mode } from "../model.js";

// ★ THE OUTER LOOP (loop engineering) ★
//   discover -> act (run the harness) -> verify -> persist state -> decide stop -> iterate
export async function runLoop(mode: Mode): Promise<void> {
  const ctx: { sandboxDir: string } = { sandboxDir: SANDBOX_DIR };
  const systemPrompt = await buildSystemPrompt();
  const goal = `Make the sandbox test suite (${TEST_FILE}) pass by fixing ${TARGET_FILE}.`;

  // MEMORY: load what prior runs recorded. The model remembers nothing; the repo does.
  const state = loadState(goal);

  console.log(`\n=== Loop-engineering lab — mode: ${mode} ===`);
  if (mode === "live") console.log(`🌐 model: ${MODEL} via OpenRouter`);
  console.log(`📓 memory: ${state.iterations.length} prior iteration(s) on record (status: ${state.status})`);
  state.status = "in_progress";

  for (let i = 1; i <= MAX_ITERATIONS; i++) {
    const n = state.iterations.length + 1; // iteration number continues across runs
    console.log(`\n──────── iteration ${n} (this run ${i}/${MAX_ITERATIONS}) ────────`);

    // 1) DISCOVER — the independent verifier reads the current state of the world.
    const before = runSandboxTests(SANDBOX_DIR);
    console.log(`🔎 verify(before): ${before.passed ? "GREEN ✅" : "RED ❌"}`);
    if (before.passed) {
      console.log(`\n🎉 Tests already pass — goal met.\n`);
      state.status = "done";
      await saveState(state);
      return;
    }

    // MEMORY → PROMPT: re-hydrate the forgetful model with what's been tried.
    const memory = recentMemory(state);
    if (memory) {
      console.log(`📓 injecting ${Math.min(state.iterations.length, 5)} prior attempt(s) into the agent prompt`);
    }

    // 2) ACT — run the inner harness (the agent) once.
    const userPrompt = [
      `The tests are failing. Make them pass by fixing ${TARGET_FILE}.`,
      memory
        ? `\n## Memory from earlier attempts (you don't remember these — the repo does)\n${memory}\n`
        : "",
      `Current output of ${TEST_FILE}:`,
      "```",
      before.output.slice(0, 2000),
      "```",
    ].join("\n");

    console.log(`🛠️  harness: running the agent…`);
    const result = await runHarness(mode, systemPrompt, userPrompt, ctx, (line) => console.log(line));

    // 3) VERIFY — re-run the independent check. This (not the model) decides "done".
    const after = runSandboxTests(SANDBOX_DIR);
    console.log(`🔎 verify(after): ${after.passed ? "GREEN ✅" : "RED ❌"}`);

    // PERSIST — record this iteration so a future process can pick up where we left off.
    state.iterations.push({
      n,
      at: new Date().toISOString(),
      before: before.passed ? "GREEN" : "RED",
      after: after.passed ? "GREEN" : "RED",
      summary: lastAssistantText(result.messages) ?? `${result.turns} turn(s), no summary`,
    });
    await saveState(state);
    console.log(`📓 wrote LOOP_STATE.md (iteration ${n} recorded)`);

    // 4) STOP? — the verifiable stop condition (Addy's /goal).
    if (after.passed) {
      console.log(`\n🎉 All tests pass after iteration ${n}. Loop terminating.\n`);
      state.status = "done";
      await saveState(state);
      return;
    }
  }

  state.status = "stopped";
  await saveState(state);
  console.log(`\n⛔ Reached MAX_ITERATIONS (${MAX_ITERATIONS}) this run without going green.\n`);
}

function lastAssistantText(messages: ChatMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "assistant" && m.content) return m.content;
  }
  return null;
}
