// test-helpers A git repo with one failing test that marks each run.
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createCountingRepo(): string {
    const repo = mkdtempSync(join(tmpdir(), "failing-tests-repo-"));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(join(repo, "package.json"), '{ "scripts": { "test": "bun test" } }');
    writeFileSync(join(repo, "a.test.ts"), 'import { appendFileSync } from "node:fs";\nimport { test } from "bun:test";\ntest("test_red", () => {\n    appendFileSync("runs.log", "x");\n    throw new Error("red");\n});\n');
    return repo;
}

export function executeListProgram(repo: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [join(import.meta.dirname, "listFailingTests.ts"), repo], { encoding: "utf8" });
}
