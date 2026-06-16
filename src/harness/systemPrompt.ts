import { promises as fs } from "node:fs";
import path from "node:path";
import { ROOT, TARGET_FILE, TEST_FILE } from "../config.js";

// The system prompt = fixed role instructions + the house rules from AGENTS.md.
// (Addy: AGENTS.md is persistent context, loaded into the harness each run.)
export async function buildSystemPrompt(): Promise<string> {
  let houseRules = "";
  try {
    houseRules = (await fs.readFile(path.join(ROOT, "AGENTS.md"), "utf8")).trim();
  } catch {
    houseRules = "(no AGENTS.md found)";
  }

  return [
    "You are a coding agent whose only job is to make the test suite pass.",
    `The target source file is ${TARGET_FILE}; the tests live in ${TEST_FILE}.`,
    "Read the failing tests and the source, then fix the source with write_file or edit_file.",
    "Call run_tests to check your work. When all tests pass, stop with a one-line summary.",
    "",
    "--- house rules (AGENTS.md) ---",
    houseRules,
  ].join("\n");
}
