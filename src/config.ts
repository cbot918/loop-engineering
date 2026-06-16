import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const ROOT = path.resolve(here, "..");
export const SANDBOX_DIR = path.join(ROOT, "sandbox");
export const STATE_MD = path.join(ROOT, "LOOP_STATE.md");
export const STATE_JSON = path.join(ROOT, "LOOP_STATE.json");

// The file under test and the test file (relative to the sandbox root).
export const TARGET_FILE = "calculator.mjs";
export const TEST_FILE = "calculator.test.mjs";

// Loop knobs.
export const MAX_ITERATIONS = Number(process.env.LOOP_MAX_ITERATIONS ?? "6");
export const MAX_INNER_TURNS = Number(process.env.LOOP_MAX_INNER_TURNS ?? "10");

// OpenRouter (OpenAI-compatible) — only used in --live mode.
export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
export const MODEL = process.env.OPENROUTER_MODEL ?? "openai/gpt-4o-mini";
export const SITE_URL = process.env.OPENROUTER_SITE_URL ?? "";
export const SITE_TITLE = process.env.OPENROUTER_SITE_TITLE ?? "loop-engineering-lab";
