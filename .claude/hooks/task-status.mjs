#!/usr/bin/env node
// Reports whether .agents/task.md holds a ready task Claude hasn't picked up yet.
//   node task-status.mjs          -> prints {"state":"new","id","task"} or {"state":"none"}
//   node task-status.mjs --claim  -> same, and records the id in .agents/.task-seen
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const taskPath = join(repo, ".agents", "task.md");
const seenPath = join(repo, ".agents", ".task-seen");
const out = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);

if (!existsSync(taskPath)) {
  out({ state: "none" });
  process.exit(0);
}
const task = readFileSync(taskPath, "utf8");
const id = task.match(/^## Task (\S+)/m)?.[1];
const status = task.match(/^Status:\s*(\w+)/m)?.[1]?.toLowerCase();
const seen = existsSync(seenPath) ? readFileSync(seenPath, "utf8").trim() : "";

if (!id || status !== "ready" || id === seen) {
  out({ state: "none", id: id ?? null, status: status ?? null });
  process.exit(0);
}
if (process.argv.includes("--claim")) writeFileSync(seenPath, id);
out({ state: "new", id, task });
