// The fix lap writes both workflow copies and stores the files that load.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { readLapState } from "./lapState.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createFolder, writeDebtLog } from "./skillBodyTestHelper.ts";
import { launchFixLap } from "./startFixLap.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";

function assertWorkflowCopyReportsTheNumberOfFixJobs(): void {
    // two log files, and one of them has no work for a fix helper
    const repo = createFolder();
    writeFileSync(`${repo}/long.ts`, "x\n");
    writeFileSync(`${repo}/none.ts`, "x\n");
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const log: DebtLog = { files: { "long.ts": 1, "none.ts": 1 }, total: 2, details: { "long.ts": { ...detail, longCommentLines: [1] }, "none.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    const copy = writeFixWorkflowCopy(2, 1, repo, `${repo}/log.json`, ["long.ts", "none.ts"]);
    // the job count leaves the skipped file out, the file count does not
    assert.equal(copy.fixJobCount, 1);
    assert.equal(copy.fixFileCount, 2);
}
test("test_workflow_copy_reports_the_number_of_fix_jobs", assertWorkflowCopyReportsTheNumberOfFixJobs);

// One file loads, one throws at load, one holds only an exported value.
function createFixRepo(fixFiles: string[]): string {
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, fixFiles, []);
    writeFileSync(`${repo}/good.ts`, "export function getValue(): number {\n    return 1;\n}\n");
    writeFileSync(`${repo}/bad.ts`, "throw new Error(\"broken\");\n");
    writeFileSync(`${repo}/values.ts`, "export const VALUES: string[] = [];\n");
    return repo;
}

function assertFixActionStoresOnlyFilesThatLoad(): void {
    // a repo with three log files
    const fixFiles = ["good.ts", "bad.ts", "values.ts"];
    const repo = createFixRepo(fixFiles);
    const log: DebtLog = JSON.parse(readFileSync(`${repo}/log.json`, "utf8"));
    const settings = { maxHelpers: 2, filesPerAgent: 1, repoRoot: repo, logPath: `${repo}/log.json`, maxFileLines: 100 };
    const report = launchFixLap(settings, log, fixFiles);
    // the state holds the two files that load and one fix lap
    const state = readLapState(repo);
    assert.deepEqual(state.loadableFiles, [`${repo}/good.ts`, `${repo}/values.ts`]);
    assert.equal(state.laps.length, 1);
    // both workflow copies exist, and the value workflow has one job
    assert.ok(existsSync(report.fixScriptPath as string));
    assert.ok(existsSync(report.valueScriptPath as string));
    assert.equal(report.valueJobCount, 1);
}
test("test_fix_action_stores_only_files_that_load", assertFixActionStoresOnlyFilesThatLoad);
