import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { listFileHashes } from "./fileHashes.ts";
import { addGitignoreLine } from "./fixWorkflowFolder.ts";
import { createEmptyRunState, getStartTestsPath, writeRunState } from "./runState.ts";
import { readFileTexts } from "./testGuardPart4.ts";
import { createGuardRepo } from "./testGuardTestHelpers.ts";

test("test_the_report_lists_the_files_that_the_run_changed", { timeout: 60000 }, () => {
    // the state folder is ignored, as in a real run
    const { repo, testPath } = createGuardRepo();
    addGitignoreLine(repo);
    writeRunState(repo, { ...createEmptyRunState(), startFileHashes: listFileHashes(repo) });
    writeFileSync(testPath, `test("b", run);\n`);
    const run = spawnSync("bun", [`${import.meta.dirname}/writeRunReport.ts`, "{}"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.changedFilesCount, 1);
    assert.equal(readFileSync(report.changedFilesPath, "utf8"), `${testPath}\n`);
});

test("test_the_report_lists_a_test_lost_since_the_start_of_the_run", { timeout: 60000 }, () => {
    const { repo, testPath } = createGuardRepo();
    writeRunState(repo, createEmptyRunState());
    writeFileSync(getStartTestsPath(repo), JSON.stringify(readFileTexts(repo)));
    writeFileSync(testPath, `test.skip("a", run);\n`);
    const run = spawnSync("bun", [`${import.meta.dirname}/writeRunReport.ts`, "{}"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const { lostTests } = JSON.parse(run.stdout);
    assert.equal(lostTests?.length, 1);
    assert.ok(lostTests[0].startsWith(testPath));
});

test("test_the_report_carries_the_debt_counts_and_the_remaining_debt_path", { timeout: 60000 }, () => {
    const { repo } = createGuardRepo();
    writeRunState(repo, createEmptyRunState());
    const run = spawnSync("bun", [`${import.meta.dirname}/writeRunReport.ts`, `{"longFile":2}`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.deepEqual(report.debtCounts, { longFile: 2 });
    assert.equal(report.remainingDebtPath, `${repo}/.claude_hooks/clear-debt-ratchet/remainingDebt.txt`);
});
