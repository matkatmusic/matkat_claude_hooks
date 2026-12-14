// test-helpers
// Turned off: no test imports it, and recordFailingTests.ts now reads one run object, not a list.
// import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createFolder } from "./skillBodyTestHelper.ts";

// export function executeProgram(repo: string, failingTests: { file: string; name: string }[]): SpawnSyncReturns<string> {
//     return spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, JSON.stringify(failingTests)], { cwd: repo, encoding: "utf8" });
// }

export function executeRecordProgram(repo: string, runPath: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, runPath], { cwd: repo, encoding: "utf8" });
}

// The file goes in its own folder: a file in the repo would change the file hashes.
export function writeRunFile(runText: string): string {
    const runPath = `${createFolder()}/testRun.json`;
    writeFileSync(runPath, JSON.stringify({ note: "", startError: "", ...JSON.parse(runText) }));
    return runPath;
}
