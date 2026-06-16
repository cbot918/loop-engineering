import { runLoop } from "./loop/runLoop.js";
import type { Mode } from "./model.js";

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
