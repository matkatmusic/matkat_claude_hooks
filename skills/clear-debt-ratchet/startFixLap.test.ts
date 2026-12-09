// The values phase and the fix phase each write their own workflow copy.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createFolder, writeDebtLog } from "./skillBodyTestHelper.ts";
import { buildValueBatches, launchFixPhase, launchValuesPhase, listLapLoadableFiles, type LapSettings } from "./startFixLap.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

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

// One file loads, one throws at load, one holds only an exported value.
function createPhaseRepo(): { settings: LapSettings; log: DebtLog; fixFiles: string[] } {
    const repo = createFolder();
    const fixFiles = ["good.ts", "bad.ts", "values.ts"];
    writeDebtLog(repo, `${repo}/log.json`, fixFiles, []);
    writeFileSync(`${repo}/good.ts`, "export function getValue(): number {\n    return 1;\n}\n");
    writeFileSync(`${repo}/bad.ts`, "throw new Error(\"broken\");\n");
    writeFileSync(`${repo}/values.ts`, "export const VALUES: string[] = [];\n");
    const settings = { maxHelpers: 2, filesPerAgent: 1, repoRoot: repo, logPath: `${repo}/log.json`, maxFileLines: 100 };
    return { settings, log: JSON.parse(readFileSync(`${repo}/log.json`, "utf8")), fixFiles };
}

function assertLoadableFilesAreOnlyFilesThatLoad(): void {
    const { settings, log, fixFiles } = createPhaseRepo();
    const factsByPath = collectSourceFacts(settings.repoRoot, log, fixFiles);
    // the file that throws at load is left out
    assert.deepEqual(listLapLoadableFiles(settings.repoRoot, log, fixFiles, factsByPath), [`${settings.repoRoot}/good.ts`, `${settings.repoRoot}/values.ts`]);
}

function assertValuesPhaseGivesOnlyTheValueWorkflow(): void {
    const { settings, log, fixFiles } = createPhaseRepo();
    const batches = buildValueBatches(settings.repoRoot, log, collectSourceFacts(settings.repoRoot, log, fixFiles));
    const report = launchValuesPhase(settings, log, fixFiles, batches);
    // one value job, its script exists, and no fix script is named
    assert.deepEqual(Object.keys(report), ["action", "total", "valueScriptPath", "valueJobCount"]);
    assert.ok(existsSync(report.valueScriptPath as string));
    assert.equal(report.valueJobCount, 1);
    // the .gitignore line is there
    assert.ok(existsSync(`${settings.repoRoot}/.gitignore`));
}

function assertFixPhaseGivesOnlyTheFixWorkflow(): void {
    const { settings, log, fixFiles } = createPhaseRepo();
    const report = launchFixPhase(settings, log, fixFiles);
    // the fix script exists and no value script is named
    // assert.deepEqual(Object.keys(report), ["action", "total", "fixScriptPath", "fixFileCount", "renames"]);
    assert.deepEqual(Object.keys(report), ["action", "total", "fixScriptPath", "fixFileCount"]);
    assert.ok(existsSync(report.fixScriptPath as string));
    assert.equal(report.fixFileCount, 3);
}

function main(): void {
    test("test_workflow_copy_reports_the_number_of_fix_jobs", assertWorkflowCopyReportsTheNumberOfFixJobs);
    test("test_loadable_files_are_only_files_that_load", assertLoadableFilesAreOnlyFilesThatLoad);
    test("test_values_phase_gives_only_the_value_workflow", assertValuesPhaseGivesOnlyTheValueWorkflow);
    test("test_fix_phase_gives_only_the_fix_workflow", assertFixPhaseGivesOnlyTheFixWorkflow);
}

if (import.meta.main) {
    main();
}
