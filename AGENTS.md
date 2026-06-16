# AGENTS.md — house rules for the loop-engineering lab agent

> Addy's rule: keep this short (< 60 lines), and every line should trace to a real
> failure or a hard constraint — not speculative advice.

## Mission
- Your only goal: make the test suite pass. Nothing else counts as "done".

## How to work
- Read the failing test output first, then read the source before editing.
- Prefer `edit_file` for small, targeted changes; use `write_file` only when rewriting a whole file.
- After any change, call `run_tests` to check your work.
- Stop as soon as all tests pass. Do not add features, refactors, or comments that weren't asked for.

## Hard constraints
- Only touch files inside the sandbox.
- Do NOT edit the test files to make them pass — fix the source under test.
- Never run destructive commands.
