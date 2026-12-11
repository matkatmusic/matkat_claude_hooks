// The lap start program runs as a real program in a repo.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { readLapState } from "./lapState.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";

// More lines than the line limit of each settings file, so the real startLap.ts splits it.
function getLongSourceText(): string {
    return `export function getTotal(): number {\n    var total = 0;\n${"    total += 1;\n".repeat(1100)}    return total;\n}\n`;
}

function executeStartLap(repo: string): { action: string; leftForYou: string[] } {
    const run = spawnSync("bun", [`${import.meta.dirname}/startLap.ts`, "2"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
}

function assertFileStillLongAfterItsSplitLapGivesOneLeftForYouLine(): void {
    // a long file that no helper splits, and three lap calls
    const repo = createRepo({ "long.ts": getLongSourceText() });
    const first = executeStartLap(repo);
    const second = executeStartLap(repo);
    const third = executeStartLap(repo);
    rmSync(readDebtPaths(repo).logPath, { force: true });
    // split one time, then the end with one line (a given-up file blocks no phase), then no new line
    assert.deepEqual([first.action, first.leftForYou], ["split", []]);
    // assert.equal(second.action, "fix");
    assert.equal(second.action, "done");
    assert.equal(second.leftForYou.length, 1);
    assert.ok(second.leftForYou[0].startsWith(`left for you: ${repo}/long.ts is still longer than `), second.leftForYou[0]);
    assert.deepEqual(third.leftForYou, []);
}

function assertFileNameLayerIsRenamedAndScannedAgain(): void {
    // a repo with one bad file name, and a text file that names it, which the rename cannot change
    const repo = createRepo({ "a-b.ts": getSourceText(), "run.txt": "bun a-b.ts\n" });
    const run = spawnSync("bun", [`${import.meta.dirname}/startLap.ts`, "2"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    // stdout is one JSON object and nothing else
    const report = JSON.parse(run.stdout);
    // the file has the new name, and the second scan led to a fix lap
    assert.ok(existsSync(`${repo}/aB.ts`));
    assert.equal(report.action, "fix");
    assert.ok(report.leftForYou.length > 0);
}

function assertSameNewNameGivesTheNameFilesAction(): void {
    // a_b.ts and a-b.ts both become aB.ts: the lap names the group, renames c-d.ts, starts no lap
    const repo = createRepo({ "a_b.ts": getSourceText(), "a-b.ts": getSourceText(), "c-d.ts": getSourceText() });
    const run = spawnSync("bun", [`${import.meta.dirname}/startLap.ts`, "2"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.action, "nameFiles");
    assert.deepEqual(report.fileNameGroups, [{ newPaths: [`${repo}/aB.ts`], listedPaths: [`${repo}/a-b.ts`, `${repo}/a_b.ts`] }]);
    assert.ok(existsSync(`${repo}/cD.ts`));
    assert.ok(existsSync(`${repo}/a_b.ts`));
    assert.equal(readLapState(repo).lapCount, 0);
}

function main(): void {
    test("test_same_new_name_gives_the_name_files_action", { timeout: 60000 }, assertSameNewNameGivesTheNameFilesAction);
    test("test_file_still_long_after_its_split_lap_gives_one_left_for_you_line", { timeout: 60000 }, assertFileStillLongAfterItsSplitLapGivesOneLeftForYouLine);
    test("test_file_name_layer_is_renamed_and_scanned_again", { timeout: 60000 }, assertFileNameLayerIsRenamedAndScannedAgain);
}

if (import.meta.main) {
    main();
}
