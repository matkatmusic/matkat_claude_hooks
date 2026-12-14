// test-helpers
// Runs the sketch lap program as a real program in a repo.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { writeModLoadBaseline } from "./listModLoadFailures.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import type { LapAnswer } from "./startSketchLap.ts";

// The run start writes the mod load baseline in a real run.
export async function executeSketchLap(repo: string): Promise<LapAnswer> {
    await writeModLoadBaseline(repo);
    const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`, "2", "3"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout) as LapAnswer;
}
