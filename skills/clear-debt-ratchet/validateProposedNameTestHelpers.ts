// test-helpers Runs validateProposedName.ts on a test repo.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

export function executeNameCheck(repo: string, checkArguments: string[]): string {
    const run = spawnSync("bun", [`${import.meta.dirname}/validateProposedName.ts`, repo, ...checkArguments], { cwd: tmpdir(), encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}
