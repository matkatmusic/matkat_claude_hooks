// #!/usr/bin/env bun
// The sketch lap program runs as a real program in a repo.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { getLongSourceText } from "./startLapScriptTestHelpers.ts";
import { addSubmoduleFolder, createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";
import { createTmuxFolder } from "./tmuxFolders.ts";

test("test_B_GET_ALL_FILES_IN_REPO_to_B_GENERATE_DEBT_RATCHET_LOG", { timeout: 120000 }, () => {
    // the repo and its submodule each hold one file with one long function
    const longFunction = `export function getTotal(): number {\n    let total = 0;\n${"    total += 1;\n".repeat(20)}    return total;\n}\n`;
    const repo = createSubmoduleSource({ "a.ts": longFunction });
    addSubmoduleFolder(repo, createSubmoduleSource({ "b.ts": longFunction }), "sub");
    const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`, "2", "3"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).debtCounts.longFunction, 2);
});

test("test_a_lap_does_not_rename_a_bad_file_name_during_the_scan", { timeout: 120000 }, () => {
    const repo = createRepo({ "bad_name.ts": getSourceText() });
    const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`, "2", "3"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).block, SketchBlock.B_RENAME_FILES);
    assert.ok(existsSync(`${repo}/bad_name.ts`));
});

// A file name layer log holds only file names: no line count makes debt.
test("test_a_long_file_with_a_bad_name_is_not_long_file_debt_yet", { timeout: 120000 }, () => {
    const repo = createRepo({ "long_name.ts": getLongSourceText() });
    const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`, "2", "3"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).debtCounts.longFile, 0);
});

test("test_a_lap_closes_the_tmux_folders_of_an_earlier_run", { timeout: 120000 }, () => {
    const repo = createRepo({ "a.ts": getSourceText() });
    const folder = createTmuxFolder(repo);
    const run = spawnSync("bun", [`${import.meta.dirname}/startSketchLap.ts`, "2", "3"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(folder), false);
});
