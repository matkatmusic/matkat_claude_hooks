// test-helpers
// Turned off: no test imports it, and recordFailingTests.ts now reads one run object, not a list.
// import { spawnSync, type SpawnSyncReturns } from "node:child_process";

// export function executeProgram(repo: string, failingTests: { file: string; name: string }[]): SpawnSyncReturns<string> {
//     return spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, JSON.stringify(failingTests)], { cwd: repo, encoding: "utf8" });
// }
