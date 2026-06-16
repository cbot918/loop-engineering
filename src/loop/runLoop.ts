import { runSandboxTests } from "./verify.js";
import { evaluateChange, computeDiff } from "./evaluate.js";
import { runHarness } from "../harness/runHarness.js";
import { buildSystemPrompt } from "../harness/systemPrompt.js";
import { loadState, recentMemory, saveState } from "./state.js";
import { MAX_ITERATIONS, MODEL, SANDBOX_DIR, TARGET_FILE, TEST_FILE } from "../config.js";
import type { ChatMessage } from "../harness/types.js";
import type { Mode } from "../model.js";

// ★ THE OUTER LOOP (loop engineering) ★
//   discover → act (generator harness) → verify (tests) → review (evaluator) →
//   persist state → decide stop → iterate
// "Done" now means BOTH the hard verifier (tests green) AND the independent
// evaluator sub-agent approving the diff.
export async function runLoop(mode: Mode): Promise<void> {
  const ctx: { sandboxDir: string } = { sandboxDir: SANDBOX_DIR };
  const systemPrompt = await buildSystemPrompt();
  const goal = `Make the sandbox test suite (${TEST_FILE}) pass by fixing ${TARGET_FILE}, and pass review.`;

  const state = loadState(goal);
  console.log(`\n=== Loop-engineering lab — mode: ${mode} ===`);
  if (mode === "live") console.log(`🌐 model: ${MODEL} via OpenRouter`);
  console.log(`📓 memory: ${state.iterations.length} prior iteration(s) on record (status: ${state.status})`);
  state.status = "in_progress";

  let reviewFeedback: string | null = null;

  for (let i = 1; i <= MAX_ITERATIONS; i++) {
    const n = state.iterations.length + 1;
    console.log(`\n──────── iteration ${n} (this run ${i}/${MAX_ITERATIONS}) ────────`);

    // 1) DISCOVER
    const before = runSandboxTests(SANDBOX_DIR);
    console.log(`🔎 verify(before): ${before.passed ? "GREEN ✅" : "RED ❌"}`);

    // 2) ACT — run the generator if tests are red OR a reviewer asked for changes.
    const needsWork = !before.passed || reviewFeedback !== null;
    let after = before;
    let summary = "no change needed";

    if (needsWork) {
      const memory = recentMemory(state);
      if (memory) console.log(`📓 injecting ${Math.min(state.iterations.length, 5)} prior attempt(s)`);
      if (reviewFeedback) console.log(`↩️ addressing reviewer feedback from last round`);

      const userPrompt = [
        `Make the tests pass by fixing ${TARGET_FILE}.`,
        reviewFeedback ? `\n## Reviewer feedback to address\n${reviewFeedback}\n` : "",
        memory ? `\n## Memory from earlier attempts (the repo remembers, you don't)\n${memory}\n` : "",
        `Current output of ${TEST_FILE}:`,
        "```",
        before.output.slice(0, 2000),
        "```",
      ].join("\n");

      console.log(`🛠️  harness (generator): running the agent…`);
      const result = await runHarness(mode, systemPrompt, userPrompt, ctx, (line) => console.log(line));
      reviewFeedback = null; // consumed

      after = runSandboxTests(SANDBOX_DIR);
      console.log(`🔎 verify(after): ${after.passed ? "GREEN ✅" : "RED ❌"}`);
      summary = lastAssistantText(result.messages) ?? `${result.turns} turn(s)`;
    }

    // PERSIST this iteration.
    state.iterations.push({
      n,
      at: new Date().toISOString(),
      before: before.passed ? "GREEN" : "RED",
      after: after.passed ? "GREEN" : "RED",
      summary,
    });
    await saveState(state);
    console.log(`📓 wrote LOOP_STATE.md (iteration ${n} recorded)`);

    // 3) Still red → iterate (the loop's whole point).
    if (!after.passed) continue;

    // 4) REVIEW — tests pass, but the writer doesn't get to declare victory.
    console.log(`🧑‍⚖️ tests GREEN — asking the evaluator sub-agent to review the diff…`);
    const verdict = await evaluateChange(mode, computeDiff(), (line) => console.log(line));

    // 5) STOP? — done only when tests pass AND the evaluator approves.
    if (verdict.approved) {
      console.log(`\n🎉 Tests GREEN and evaluator APPROVED after iteration ${n}. Goal met.\n`);
      state.status = "done";
      await saveState(state);
      return;
    }

    console.log(`↩️ evaluator requested changes — looping back to the generator.`);
    reviewFeedback = verdict.line;
  }

  state.status = "stopped";
  await saveState(state);
  console.log(`\n⛔ Reached MAX_ITERATIONS (${MAX_ITERATIONS}) without a green + approved result.\n`);
}

function lastAssistantText(messages: ChatMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "assistant" && m.content) return m.content;
  }
  return null;
}
