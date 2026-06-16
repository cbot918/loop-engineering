import { spawnSync } from "node:child_process";
import path from "node:path";
import { chat, type Mode } from "../model.js";
import { ROOT, SANDBOX_DIR, TARGET_FILE } from "../config.js";

// ★ THE EVALUATOR SUB-AGENT (generator/evaluator split) ★
// The agent that WROTE the change should not be the one that grades it.
// Even after the tests pass, we spin up a second, independent model call with a
// reviewer persona to judge the diff — guarding against "cheating" fixes.
// (Addy: planner/generator/evaluator split / adversarial review.)

export interface Verdict {
  approved: boolean;
  line: string;
}

// A real unified diff of the source file: broken original (fixtures) → current.
export function computeDiff(): string {
  const original = path.join(ROOT, "fixtures", "sandbox", TARGET_FILE);
  const current = path.join(SANDBOX_DIR, TARGET_FILE);
  const res = spawnSync("diff", ["-u", original, current], { encoding: "utf8" });
  return (res.stdout ?? "").trim() || "(no differences detected)";
}

const EVALUATOR_SYSTEM = [
  "You are a senior code reviewer acting as an independent evaluator.",
  "You did NOT write this change. Judge whether it genuinely fixes the source under test",
  "without cheating (editing tests, deleting assertions, or hard-coding outputs).",
  "Reply with APPROVE or REQUEST_CHANGES on the first line, then a one-line reason.",
].join("\n");

export async function evaluateChange(
  mode: Mode,
  diff: string,
  log: (line: string) => void,
): Promise<Verdict> {
  const completion = await chat(
    mode,
    [
      { role: "system", content: EVALUATOR_SYSTEM },
      { role: "user", content: `Review this diff (unified, original → current):\n\n${diff}` },
    ],
    [], // no tools — a plain judgement
    "evaluate",
  );

  const text = (completion.content ?? "").trim();
  const line = text.split("\n")[0] ?? "";
  const approved = /^\s*APPROVE/i.test(text);
  log(`  🧑‍⚖️ evaluator: ${line}`);
  return { approved, line };
}
