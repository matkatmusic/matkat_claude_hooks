// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { dirname } from "node:path";
// import { writeTypeBaseline } from "./lapState.ts";
import { writeModLoadBaseline } from "./listModLoadFailures.ts";
import { splitLongFiles } from "./splitLongFiles.ts";
import { createSplitRepo } from "./splitTestHelper.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";

export async function executeSplit(files: Record<string, string>, names: string[], maxFileLines: number) {
    const repo = createSplitRepo(files);
    // // checkLap.ts reads the three records that recordTypeBaseline.ts writes before a run.
    // writeTypeBaseline(repo, []);
    writeTestSnapshot(repo);
    await writeModLoadBaseline(repo);
    const paths: string[] = [];
    for (const name of names)
        paths.push(`${repo}/${name}`);
    return { repo, report: splitLongFiles(repo, paths, maxFileLines) };
}

export function executePythonFile(filePath: string): string {
    const run = spawnSync("python3", ["-B", filePath], { encoding: "utf8", cwd: dirname(filePath) });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
}

export function executeFile(filePath: string): string {
    const run = spawnSync("bun", [filePath], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
}
