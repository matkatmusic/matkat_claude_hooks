import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRepo, executeScript, getLogPath, listPromptFiles, readFixJobs, runScript } from "./writeFixWorkflowTestHelper.ts";
// import { readJobsOfDebtLines } from "./writePromptFilesTestHelpers.ts";
import { collectFactsOfPythonFile, readJobsOfDebtLines } from "./writePromptFilesTestHelpers.ts";
import { createDetail, createRepo as createRepoOfFiles, createSourceFacts } from "./buildFixPromptTestHelpers.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";
import { listExportedValueJobs } from "./exportedValueJobs.ts";

test("test_a_python_file_with_exported_value_debt_gets_one_value_job", () => {
    // log with a message on a top-level value line
    const repo = createRepoOfFiles({ "a.py": "TOTALS = []\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: "No global variables." }] });
    const log = { files: { "a.py": 1 }, total: 1, details: { "a.py": detail } };
    // listExportedValueJobs with collectSourceFacts gives one job with that value name
    const jobs = listExportedValueJobs(repo, log, collectSourceFacts(repo, log, ["a.py"]), new Map());
    assert.equal(jobs.length, 1);
    assert.deepEqual(jobs[0].valueNames, ["TOTALS"]);
});

test("test_collectSourceFacts_lists_the_functions_of_a_python_file", () => {
    // temp repo with a.py with two functions and a log entry with missingTest true
    const facts = collectFactsOfPythonFile("def addOne(number):\n    return number + 1\n\n\ndef addTwo(number):\n    return number + 2\n");
    // assert exportedNames has both names
    assert.deepEqual(facts?.exportedNames, ["addOne", "addTwo"]);
});

test("test_collectSourceFacts_marks_python_import_work", () => {
    // a.py with a top-level call and missingTest true
    const facts = collectFactsOfPythonFile("print(1)\n");
    // assert hasBlockedInitializer is true
    assert.equal(facts?.hasBlockedInitializer, true);
});

test("test_collectFixFacts_puts_a_misnamed_python_function_on_the_rename_list", () => {
    // a.py with `def totals(orders):` and a verb message at the line and column of the name totals
    const repo = createRepoOfFiles({ "a.py": "def totals(orders):\n    return orders\n" });
    const eslintMessages = [{ line: 1, column: 5, message: "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder." }];
    const detail = createDetail({ eslintMessages });
    // call collectSourceFacts then collectFixFacts
    const sourceFacts = collectSourceFacts(repo, { files: { "a.py": 1 }, total: 1, details: { "a.py": detail } }, ["a.py"]).get(`${repo}/a.py`);
    const facts = collectFixFacts(`${repo}/a.py`, repo, detail, sourceFacts, []);
    // assert exportedFunctionsToName holds totals
    assert.deepEqual(facts.exportedFunctionsToName, ["totals"]);
    // assert exportedNames does not hold totals
    assert.equal(facts.exportedNames.includes("totals"), false);
});

test("test_collectFixFacts_marks_python_top_level_code_as_import_work", () => {
    // a.py whose log entry has the Python TopLevelCode message, source facts with hasBlockedInitializer false
    const repo = createRepoOfFiles({ "a.py": "print(1)\n" });
    const message = 'Write code inside functions. The top level allows only imports, type, function and class declarations, and one `if __name__ == "__main__":` block that calls main().';
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message }] });
    // call collectFixFacts
    const facts = collectFixFacts(`${repo}/a.py`, repo, detail, createSourceFacts({ hasBlockedInitializer: false }), []);
    // assert hasImportWork is true
    assert.equal(facts.hasImportWork, true);
});

test("test_the_prompt_of_a_ts_file_with_no_test_holds_the_traced_function_lists", () => {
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
});

test("test_two_files_with_the_same_name_get_two_prompt_files", () => {
    const repo = createRepo();
    const { run } = executeScript(["1"], ["a.ts", "sub/a.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 2);
});

test("test_after_a_second_run_only_its_prompt_files_exist", () => {
    const repo = createRepo();
    executeScript(["1"], ["old.ts", "also.ts"], repo);
    const { run } = executeScript(["1"], ["new.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 1);
    const sourcePaths: string[] = [];
    for (const job of readFixJobs(JSON.parse(run.stdout).scriptPath))
        sourcePaths.push(job[0]);
    assert.deepEqual(sourcePaths, [`${repo}/new.ts`]);
});

test("test_file_with_only_exported_value_debt_gets_one_fix_job", () => {
    // A file whose one debt message is on an exported value, and no missing test.
    const repo = createRepo();
    const fixJobs = readJobsOfDebtLines(repo, "export const LIMIT = 5;\n", [1]);
    // The flagged value is real work for a fix helper.
    assert.equal(fixJobs.length, 1);
    assert.equal(listPromptFiles(repo).length, 1);
});

test("test_file_with_local_and_exported_value_debt_gets_one_fix_job", () => {
    // Line 1 is an exported value with debt, line 2 is a local value with debt.
    const repo = createRepo();
    const fixJobs = readJobsOfDebtLines(repo, "export const LIMIT = 5;\nconst step = 1;\n", [1, 2]);
    // The file gets one job and one prompt file.
    assert.equal(fixJobs.length, 1);
    assert.equal(fixJobs[0][0], `${repo}/a.ts`);
    assert.equal(listPromptFiles(repo).length, 1);
    // The prompt names the exported value. It holds no message line.
    const prompt = readFileSync(fixJobs[0][1], "utf8");
    assert.ok(prompt.includes("LIMIT"));
    // assert.ok(prompt.includes("export const LIMIT"));
});

test("test_the_rename_list_of_the_log_reaches_the_prompt", () => {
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
});
