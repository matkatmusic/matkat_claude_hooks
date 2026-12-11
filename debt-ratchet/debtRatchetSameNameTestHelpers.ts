// test-helpers
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import type { FileDebt } from "./debtCompute.ts";

export function createFileDebt(file: string): FileDebt {
    return { file, current: 0, lines: [], reformatted: false, lineCount: 4, missingTest: false, misnamedFunctionNames: [], eslintMessages: [] };
}

export function executeReadOnlyReport(repo: string): string {
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`, "--read-only"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}
