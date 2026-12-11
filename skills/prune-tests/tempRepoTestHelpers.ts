// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import type { TestRecord } from "./listTests.ts";

// A new git repo outside dotfiles. The global ignore file of this computer does not count.
export function createRepo(files: Record<string, string>): string {
    const repoRoot = realpathSync(mkdtempSync(`${tmpdir()}/prune tests-`));
    spawnSync("git", ["init", "-q"], { cwd: repoRoot });
    spawnSync("git", ["config", "core.excludesFile", "/dev/null"], { cwd: repoRoot });
    for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repoRoot}/${name}`), { recursive: true });
        writeFileSync(`${repoRoot}/${name}`, text);
    }
    spawnSync("git", ["add", "-A"], { cwd: repoRoot });
    return repoRoot;
}

export function createTestRecord(values: Partial<TestRecord>): TestRecord {
    const defaults: TestRecord = { file: "a.test.ts", title: "test_a", callStartLine: 1, callEndLine: 1, functionName: "assertA", functionStartLine: 3, functionEndLine: 5, fingerprint: "aaaaaaaaaaaa", importPaths: [] };
    return { ...defaults, ...values };
}
