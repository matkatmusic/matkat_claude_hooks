import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRepo, executeScript, getLogPath, listPromptFiles, readFixJobs, runScript } from "./writeFixWorkflowTestHelper.ts";

function assertPromptOfTsFileWithNoTestHoldsTracedFunctionLists(): void {
    // A file with one export that fetches and one that does not, and no test file.
    const repo = createRepo();
    writeFileSync(`${repo}/a.ts`, `export function addOne(n: number) { return n + 1; }\nexport function loadPage() { return fetch("x"); }\n`);
    const logPath = getLogPath(repo);
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 2, missingTest: true };
    writeFileSync(logPath, JSON.stringify({ files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail } }));
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.equal(run.status, 0, run.stderr);
    const prompt = readFileSync(readFixJobs(JSON.parse(run.stdout).scriptPath)[0][1], "utf8");
    assert.ok(prompt.includes("\n- addOne\n"));
    assert.ok(prompt.includes("\n// - loadPage\n"));
    assert.equal(prompt.includes("\n- loadPage\n"), false);
}
test("test_the_prompt_of_a_ts_file_with_no_test_holds_the_traced_function_lists", assertPromptOfTsFileWithNoTestHoldsTracedFunctionLists);

function assertTwoFilesWithSameNameGetTwoPromptFiles(): void {
    const repo = createRepo();
    const { run } = executeScript(["1"], ["a.ts", "sub/a.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 2);
}
test("test_two_files_with_the_same_name_get_two_prompt_files", assertTwoFilesWithSameNameGetTwoPromptFiles);

function assertAfterSecondRunOnlyItsPromptFilesExist(): void {
    const repo = createRepo();
    executeScript(["1"], ["old.ts", "also.ts"], repo);
    const { run } = executeScript(["1"], ["new.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 1);
    const sourcePaths: string[] = [];
    for (const job of readFixJobs(JSON.parse(run.stdout).scriptPath))
        sourcePaths.push(job[0]);
    assert.deepEqual(sourcePaths, [`${repo}/new.ts`]);
}
test("test_after_a_second_run_only_its_prompt_files_exist", assertAfterSecondRunOnlyItsPromptFilesExist);

// Writes a.ts with one debt message on each given line, runs the script, and returns the fix jobs.
function readJobsOfDebtLines(repo: string, sourceText: string, debtLines: number[]): [string, string][] {
    writeFileSync(`${repo}/a.ts`, sourceText);
    const eslintMessages: { line: number; column: number; message: string }[] = [];
    for (const line of debtLines)
        eslintMessages.push({ line, column: 1, message: "No global variables: move the value into a function." });
    const detail = { eslintLines: debtLines, eslintMessages, longCommentLines: [], lineCount: 2, missingTest: false };
    const logPath = getLogPath(repo);
    writeFileSync(logPath, JSON.stringify({ files: { "a.ts": debtLines.length }, total: debtLines.length, details: { "a.ts": detail } }));
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.equal(run.status, 0, run.stderr);
    return readFixJobs(JSON.parse(run.stdout).scriptPath);
}

// function assertFileWithOnlyExportedValueDebtGetsNoFixJob(): void {
//     // A file whose one debt message is on an exported value, and no missing test.
//     const repo = createRepo();
//     const fixJobs = readJobsOfDebtLines(repo, "export const LIMIT = 5;\n", [1]);
//     // No fix job and no prompt file exist.
//     assert.deepEqual(fixJobs, []);
//     assert.deepEqual(listPromptFiles(repo), []);
// }
// test("test_file_with_only_exported_value_debt_gets_no_fix_job", assertFileWithOnlyExportedValueDebtGetsNoFixJob);

function assertFileWithOnlyExportedValueDebtGetsOneFixJob(): void {
    // A file whose one debt message is on an exported value, and no missing test.
    const repo = createRepo();
    const fixJobs = readJobsOfDebtLines(repo, "export const LIMIT = 5;\n", [1]);
    // The flagged value is real work for a fix helper.
    assert.equal(fixJobs.length, 1);
    assert.equal(listPromptFiles(repo).length, 1);
}
test("test_file_with_only_exported_value_debt_gets_one_fix_job", assertFileWithOnlyExportedValueDebtGetsOneFixJob);

function assertFileWithLocalAndExportedValueDebtGetsOneFixJob(): void {
    // Line 1 is an exported value with debt, line 2 is a local value with debt.
    const repo = createRepo();
    const fixJobs = readJobsOfDebtLines(repo, "export const LIMIT = 5;\nconst step = 1;\n", [1, 2]);
    // The file gets one job and one prompt file.
    assert.equal(fixJobs.length, 1);
    assert.equal(fixJobs[0][0], `${repo}/a.ts`);
    assert.equal(listPromptFiles(repo).length, 1);
    // The prompt names the exported value, and holds its message line.
    const prompt = readFileSync(fixJobs[0][1], "utf8");
    assert.ok(prompt.includes("LIMIT"));
    // assert.equal(prompt.includes("export const LIMIT"), false);
    assert.ok(prompt.includes("export const LIMIT"));
}
test("test_file_with_local_and_exported_value_debt_gets_one_fix_job", assertFileWithLocalAndExportedValueDebtGetsOneFixJob);

function assertRenameListOfTheLogReachesThePrompt(): void {
    // The log marks a function of a.ts for renaming; the file text lacks that name.
    const repo = createRepo();
    writeFileSync(`${repo}/a.ts`, "const step = 1;\n");
    const eslintMessages = [{ line: 1, column: 1, message: "Function names need a verb from FUNCTION_VERBS." }];
    const detail = { eslintLines: [1], eslintMessages, longCommentLines: [], lineCount: 1, missingTest: false };
    const exportedFunctionsToRename = [{ path: `${repo}/a.ts`, functionName: "markedFunction" }];
    const logPath = getLogPath(repo);
    writeFileSync(logPath, JSON.stringify({ files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail }, exportedFunctionsToRename }));
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.equal(run.status, 0, run.stderr);
    // The name reaches the prompt file.
    assert.ok(readFileSync(readFixJobs(JSON.parse(run.stdout).scriptPath)[0][1], "utf8").includes("markedFunction"));
}
test("test_the_rename_list_of_the_log_reaches_the_prompt", assertRenameListOfTheLogReachesThePrompt);
