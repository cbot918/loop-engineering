import { spawnSync } from "node:child_process";
import { TEST_FILE } from "../config.js";

export interface TestResult {
  passed: boolean;
  output: string;
}

// The independent verifier. It runs the real test command and reports pass/fail
// from the exit code. The agent never grades itself — THIS is the source of
// truth for "done" (Addy: verification separation / the /goal stop condition).
export function runSandboxTests(sandboxDir: string): TestResult {
  const res = spawnSync("node", ["--test", TEST_FILE], {
    cwd: sandboxDir,
    encoding: "utf8",
  });
  const output = `${res.stdout ?? ""}${res.stderr ?? ""}`.trim();
  return { passed: res.status === 0, output };
}
