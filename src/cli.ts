import { runLoop } from "./loop/runLoop.js";
import type { Mode } from "./model.js";

// Auto-load .env (Node 22+) so `npm run loop:live` works without `source .env`.
// Loads every var in .env (provider-agnostic); silently skips if there's no file.
try {
  process.loadEnvFile();
} catch {
  // no .env present — fine, mock mode needs nothing
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const command = argv[0] ?? "run";

  if (command !== "run") {
    console.error(`Unknown command: ${command}\nUsage: tsx src/cli.ts run [--mock|--live]`);
    process.exit(1);
  }

  const mode: Mode = argv.includes("--live") ? "live" : "mock";
  await runLoop(mode);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
