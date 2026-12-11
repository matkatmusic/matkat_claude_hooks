// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { createOneTestFileText } from "./sameNameTestHelpers.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";

// A repo with one test file, a proposed prune, and the verdict file of the judge.
export function createVerdictRepo(verdict: "keep" | "prune", testname: string): string {
    const records = [{ file: "a.test.ts", testname, verdict, reason: "useful" }];
    const proposed = [{ file: "a.test.ts", testname, verdict: "prune", reason: "no use" }];
    return createRepo({ "a.test.ts": createOneTestFileText("1"), "chunks.json": "[]", "verdicts/proposed-0.json": JSON.stringify(proposed), "verdicts/verdict-0.json": JSON.stringify(records) });
}

export function executeRecordCommand(repoRoot: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/recordKeptTests.ts`, "verdicts"], { cwd: repoRoot, encoding: "utf8" });
}
