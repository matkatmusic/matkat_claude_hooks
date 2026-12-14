// The values phase and the fix phase each write their own workflow copy.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DebtKind } from "./debtKinds.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createMixedFormRepo, listSectionTitles } from "./shortFixPromptTestHelpers.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import { buildValueBatches, launchFixPhase, launchGlobalsFix, launchValuesPhase, listLapLoadableFiles } from "./startFixLap.ts";
import { createPhaseRepo } from "./startFixLapTestHelpers.ts";
import { createSettings } from "./startLapLaunchTestHelper.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
import { readFixJobs } from "./writeFixWorkflowTestHelper.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

test("test_a_kind_fix_writes_prompts_only_for_files_with_that_kind", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "x\n");
    writeFileSync(`${repo}/b.ts`, "x\n");
    const longMessage = { line: 1, column: 1, message: "Function 'getOne' has too many lines (20). Maximum allowed is 15." };
    const globalMessage = { line: 1, column: 1, message: "No global variables: x" };
    const detail = { eslintLines: [1], longCommentLines: [], lineCount: 1, missingTest: false };
    const log: DebtLog = { files: { "a.ts": 1, "b.ts": 1 }, total: 2, details: { "a.ts": { ...detail, eslintMessages: [longMessage] }, "b.ts": { ...detail, eslintMessages: [globalMessage] } } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    const report = launchFixPhase(createSettings(repo), log, DebtKind.LongFunction);
    const fixJobs = readFixJobs(report.fixScriptPath as string);
    assert.equal(fixJobs.length, 1);
    assert.equal(fixJobs[0][0], `${repo}/a.ts`);
    assert.ok(readFileSync(fixJobs[0][1], "utf8").includes("--kind longFunction"));
});

test("test_a_file_with_only_a_lost_test_gets_a_fix_prompt", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.test.ts`, "x\n");
    const log: DebtLog = { files: {}, total: 0, details: {} };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    const report = launchFixPhase(createSettings(repo), log, DebtKind.Other, [`${repo}/a.test.ts`]);
    assert.ok(report.fixScriptPath);
    const fixJobs = readFixJobs(report.fixScriptPath as string);
    assert.equal(fixJobs.length, 1);
    assert.equal(fixJobs[0][0], `${repo}/a.test.ts`);
});

test("test_a_file_with_other_debt_and_a_lost_test_gets_one_prompt", () => {
    // a real debt log has full paths as keys
    const repo = createFolder();
    writeFileSync(`${repo}/a.test.ts`, "x\n");
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest: false };
    const log: DebtLog = { files: { [`${repo}/a.test.ts`]: 1 }, total: 1, details: { [`${repo}/a.test.ts`]: detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    const report = launchFixPhase(createSettings(repo), log, DebtKind.Other, [`${repo}/a.test.ts`]);
    assert.ok(report.fixScriptPath);
    assert.equal(readFixJobs(report.fixScriptPath as string).length, 1);
});

test("test_a_test_form_fix_prompt_holds_only_the_check_and_test_sections", () => {
    const { repo, log } = createMixedFormRepo();
    const report = launchFixPhase(createSettings(repo), log, DebtKind.TestForm);
    assert.ok(report.fixScriptPath);
    const prompt = readFileSync(readFixJobs(report.fixScriptPath as string)[0][1], "utf8");
    assert.deepEqual(listSectionTitles(prompt), ["## Debt check", "## Tests"]);
    assert.ok(prompt.includes("--kind testForm"));
});

test("test_an_exported_global_gets_the_value_workflow", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "export const VALUES: string[] = [];\n");
    const detail = { eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message: "No global variables: x" }], longCommentLines: [], lineCount: 1, missingTest: false };
    const log: DebtLog = { files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    const report = launchGlobalsFix(createSettings(repo), log);
    assert.ok(report.valueScriptPath);
});

test("test_a_local_global_gets_a_fix_prompt", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "const values: string[] = [];\nexport function getValues(): string[] {\n    return values;\n}\n");
    const detail = { eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message: "No global variables: x" }], longCommentLines: [], lineCount: 4, missingTest: false };
    const log: DebtLog = { files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    const report = launchGlobalsFix(createSettings(repo), log);
    assert.ok(report.fixScriptPath);
});

test("test_workflow_copy_reports_the_number_of_fix_jobs", () => {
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
});

test("test_loadable_files_are_only_files_that_load", () => {
    const { settings, log, fixFiles } = createPhaseRepo();
    const factsByPath = collectSourceFacts(settings.repoRoot, log, fixFiles);
    // the file that throws at load is left out
    assert.deepEqual(listLapLoadableFiles(settings.repoRoot, log, fixFiles, factsByPath), [`${settings.repoRoot}/good.ts`, `${settings.repoRoot}/values.ts`]);
});

test("test_values_phase_gives_only_the_value_workflow", () => {
    const { settings, log, fixFiles } = createPhaseRepo();
    const batches = buildValueBatches(settings.repoRoot, log, collectSourceFacts(settings.repoRoot, log, fixFiles));
    const report = launchValuesPhase(settings, log, fixFiles, batches);
    // one value job, its script exists, and no fix script is named
    assert.deepEqual(Object.keys(report), ["action", "total", "valueScriptPath", "valueJobCount"]);
    assert.ok(existsSync(report.valueScriptPath as string));
    assert.equal(report.valueJobCount, 1);
    // the .gitignore line is there
    assert.ok(existsSync(`${settings.repoRoot}/.gitignore`));
});

test("test_fix_phase_gives_only_the_fix_workflow", () => {
    const { settings, log, fixFiles } = createPhaseRepo();
    // const report = launchFixPhase(settings, log, fixFiles);
    const report = launchFixPhase(settings, log, undefined);
    // the fix script exists and no value script is named
    assert.deepEqual(Object.keys(report), ["action", "total", "fixScriptPath", "fixFileCount"]);
    assert.ok(existsSync(report.fixScriptPath as string));
    assert.equal(report.fixFileCount, 3);
});
