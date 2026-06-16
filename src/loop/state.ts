import { promises as fs } from "node:fs";
import { readFileSync } from "node:fs";
import { STATE_JSON, STATE_MD } from "../config.js";

// ★ STATE / MEMORY ★
// The model forgets everything between runs. The repo doesn't.
// This module persists the loop's progress to LOOP_STATE.json (machine) and
// LOOP_STATE.md (human), so a fresh process — with a model that remembers
// nothing — can re-hydrate what's been tried. (Addy's "6th element".)

export interface IterationRecord {
  n: number;
  at: string; // ISO timestamp
  before: "RED" | "GREEN";
  after: "RED" | "GREEN";
  summary: string; // the agent's final line / what happened
}

export interface LoopState {
  goal: string;
  startedAt: string;
  updatedAt: string;
  status: "in_progress" | "done" | "stopped";
  iterations: IterationRecord[];
}

export function loadState(goal: string): LoopState {
  try {
    return JSON.parse(readFileSync(STATE_JSON, "utf8")) as LoopState;
  } catch {
    const now = new Date().toISOString();
    return { goal, startedAt: now, updatedAt: now, status: "in_progress", iterations: [] };
  }
}

export async function saveState(state: LoopState): Promise<void> {
  state.updatedAt = new Date().toISOString();
  await fs.writeFile(STATE_JSON, JSON.stringify(state, null, 2), "utf8");
  await fs.writeFile(STATE_MD, renderMarkdown(state), "utf8");
}

// The slice of memory we re-inject into the agent's prompt each run.
export function recentMemory(state: LoopState, n = 5): string {
  const recent = state.iterations.slice(-n);
  if (recent.length === 0) return "";
  return recent
    .map((it) => `- iteration ${it.n} (${it.before}→${it.after}): ${it.summary}`)
    .join("\n");
}

function renderMarkdown(state: LoopState): string {
  const lines = [
    "# LOOP_STATE",
    "",
    `- **goal:** ${state.goal}`,
    `- **status:** ${state.status}`,
    `- **started:** ${state.startedAt}`,
    `- **updated:** ${state.updatedAt}`,
    `- **iterations:** ${state.iterations.length}`,
    "",
    "## History",
  ];
  if (state.iterations.length === 0) {
    lines.push("_(none yet)_");
  } else {
    for (const it of state.iterations) {
      lines.push(`- **#${it.n}** ${it.before} → ${it.after} — ${it.summary} _(${it.at})_`);
    }
  }
  lines.push("");
  return lines.join("\n");
}
