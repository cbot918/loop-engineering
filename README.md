# Loop-Engineering Lab

A tiny, hand-built coding agent you can read end-to-end, built to learn two ideas
from Addy Osmani:

- **Harness engineering** — everything around the model that turns it into an agent.
- **Loop engineering** — the outer orchestration that makes the agent run, verify, and iterate to a goal.

The agent's job: fix a deliberately-broken module in [`sandbox/`](./sandbox) until its
tests pass.

## The three layers

```
LOOP   (loop engineering)  discover → act → verify → decide stop → iterate   → src/loop/
  └─ HARNESS (harness eng.) tools · dispatch · hooks · permissions · context   → src/harness/
        └─ MODEL (engine)   a script (mock) or any OpenRouter model (live)      → src/model.ts
```

> **Harness** turns a model that *talks* into an agent that *does*.
> **Loop** turns an agent that *does* into a system that *runs, verifies, and iterates*.

## Run it (no API key needed)

```bash
npm install
npm run reset       # put the sandbox into its broken state
npm run loop:mock   # watch the harness + loop fix it with a scripted model
```

`--mock` fakes only the *model's responses* — the entire harness and loop are real
code running for real. That boundary (`src/model.ts`) is exactly Addy's point:
*"if you're not the model, you're the harness."*

## Run it live (OpenRouter)

```bash
cp .env.example .env   # then set OPENROUTER_API_KEY and OPENROUTER_MODEL
npm run reset          # put the sandbox back into its broken state
npm run loop:live      # .env auto-loads; a real model fixes the bugs
```

Use a tool-calling-capable model (e.g. `openai/gpt-4o-mini`, `anthropic/claude-3.5-sonnet`).

## Concept → code map

| Addy concept | Where it lives |
| --- | --- |
| Agent = Model + Harness; the agentic loop | [`src/harness/runHarness.ts`](src/harness/runHarness.ts) |
| Model is a swappable engine (mock/live boundary) | [`src/model.ts`](src/model.ts) |
| Tool curation (name/description/schema in context) | [`src/harness/tools.ts`](src/harness/tools.ts) |
| Loop engineering: discover→act→verify→iterate | [`src/loop/runLoop.ts`](src/loop/runLoop.ts) |
| Verifiable stop condition (`/goal`) + verification separation | [`src/loop/verify.ts`](src/loop/verify.ts) |
| Persistent context / house rules (AGENTS.md) | [`AGENTS.md`](AGENTS.md) |
| State / memory (the repo remembers) | [`src/loop/state.ts`](src/loop/state.ts) → `LOOP_STATE.md` |
| Enforcement layer (hooks + permissions) | [`src/harness/hooks.ts`](src/harness/hooks.ts) + [`permissions.ts`](src/harness/permissions.ts) |
| Generator/evaluator split (verification sub-agent) | [`src/loop/evaluate.ts`](src/loop/evaluate.ts) |

All six levels are built: L0 inner harness loop · L1 outer loop + verifier · L2 state/memory ·
L3 live via OpenRouter · L4 hooks/permissions · L5 evaluator sub-agent.

## Two demos to watch

```bash
# The enforcement layer blocking a cheat (edit tests) and an escape (write outside sandbox):
npm run reset && npx tsx src/demos/enforcement.ts

# The generator/evaluator loop: force the reviewer to reject once, then watch it re-loop:
npm run reset && EVAL_FORCE_REJECT=1 npm run loop:mock
```

"Done" means tests GREEN **and** the independent evaluator approving the diff —
the agent that wrote the change does not get to grade it.

## Extend it (ideas)

- Add a real `bash` tool and a `preToolUse` rule blocking `rm -rf` / `git push --force`.
- Trim/compact the message array in `runHarness` when it grows (context management).
- Run each attempt in a git worktree so parallel agents don't collide.
- Drive the loop on a schedule (an "automation") and triage results into `LOOP_STATE.md`.
- Make the sandbox a multi-file repo with harder bugs so the outer loop takes several iterations.
