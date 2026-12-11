// test-helpers
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import type { SpawnSyncReturns } from "node:child_process";

export function buildResult(overrides: Partial<SpawnSyncReturns<string>>): SpawnSyncReturns<string> {
    return { pid: 1, output: [], stdout: "", stderr: "", status: 0, signal: null, ...overrides };
}

export function createRoot(withGit: boolean): string {
    const root = mkdtempSync(`${tmpdir()}/hook-log-`);
    if (withGit)
        mkdirSync(`${root}/.git`);
    return root;
}

export function readOnlyLog(root: string, hookName: string): string {
    const days = readdirSync(`${root}/.claude_hooks/logs`);
    assert.equal(days.length, 1);
    assert.match(days[0], /^\d{4}-\d{2}-\d{2}$/);
    return readFileSync(`${root}/.claude_hooks/logs/${days[0]}/${hookName}.log`, "utf8");
}
