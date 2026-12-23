import { test } from "node:test";
import { strict as assert } from "node:assert";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { formatFailureLines } from "./checkJob.ts";
import { createBrokenPython, createJob, createJobRepo, createNumberedLines, executeJobCheck, getBunTest,getCleanSource, getLongFunctionSource, getPythonTest, storeJobs } from "./checkJobTestHelpers.ts";

test("test_checkJob_prints_nothing_for_a_clean_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(1) });
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_prints_a_debt_message_of_the_job_type", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.ts": "export let counter = 0;\n" });
    storeJobs(repo, createJob(repo, "a.ts", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.match(run.stdout, /^a\.ts: No global variables/, run.stderr);
});

test("test_checkJob_prints_a_long_function_for_a_long_function_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.ts": getLongFunctionSource() });
    storeJobs(repo, createJob(repo, "a.ts", WorkType.LongFunction));
    const run = executeJobCheck(repo);
    assert.match(run.stdout, /^a\.ts: A function has too many lines/, run.stderr);
});

test("test_checkJob_drops_a_debt_message_of_another_type", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.ts": "export function one(): number {\n    return 1;\n}\n" });
    storeJobs(repo, createJob(repo, "a.ts", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_prints_a_message_of_a_changed_spec_helper_file", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.ts": "export function getOne(): number {\n    return 1;\n}\n", "a.spec.ts": "import \"./a.ts\";\n", "aSpecHelpers.ts": "// test-helpers\nexport let counter = 0;\n" });
    storeJobs(repo, createJob(repo, "a.ts", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.match(run.stdout, /aSpecHelpers\.ts: No global variables/, run.stderr);
});

test("test_checkJob_prints_a_file_that_does_not_parse_for_each_job_type", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": "def (:\n", "test_a.py": getPythonTest(1) });
    storeJobs(repo, createJob(repo, "a.py", WorkType.FunctionName));
    const run = executeJobCheck(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^a\.py: This file does not parse/);
});

test("test_checkJob_prints_a_type_error_for_each_job_type", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": "def get_one():\n    return missing_name\n" });
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.match(run.stdout, /missing_name/, run.stderr);
});

test("test_checkJob_drops_name_messages_for_a_name_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.ts": "export function one(): number {\n    return 1;\n}\n" });
    storeJobs(repo, createJob(repo, "a.ts", WorkType.FunctionName));
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_runs_no_test_of_an_unchanged_file_for_a_name_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) });
    const job = createJob(repo, "a.py", WorkType.FunctionName);
    job.sentAtSeconds = Math.floor(Date.now() / 1000) + 100;
    storeJobs(repo, job);
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_prints_a_failing_test_of_a_changed_file_for_a_name_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) });
    storeJobs(repo, createJob(repo, "a.py", WorkType.FunctionName));
    const run = executeJobCheck(repo);
    assert.equal(run.stdout, "test_a.py: test_get_one\n", run.stderr);
});

test("test_checkJob_prints_a_failing_python_test_of_the_job_file", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) });
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.equal(run.stdout, "test_a.py: test_get_one\n", run.stderr);
});

test("test_checkJob_prints_a_failing_test_that_pytest_runs", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2), "conftest.py": "" });
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.equal(run.stdout, "test_a.py: test_get_one\n", run.stderr);
});

test("test_checkJob_throws_when_the_test_program_does_not_start", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(1) });
    createBrokenPython(repo);
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
});

test("test_checkJob_runs_a_test_file_that_imports_the_job_file", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_other.py": getPythonTest(2) });
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.match(run.stdout, /test_other\.py: test_get_one/, run.stderr);
});

test("test_checkJob_drops_a_failing_test_file_that_another_open_job_holds", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2), "b.py": getCleanSource() });
    const otherJob = createJob(repo, "b.py", WorkType.TopLevelFileDebt, "walk2");
    otherJob.heldPaths.push(`${repo}/test_a.py`);
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt), otherJob);
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_does_not_fail_on_a_test_file_with_no_test", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": "# test_one is off\n" });
    storeJobs(repo, createJob(repo, "a.py", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_prints_a_failing_typescript_test_of_a_failingTest_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.test.ts": getBunTest("throw new Error(\"red\");") });
    storeJobs(repo, createJob(repo, "a.test.ts", WorkType.FailingTest));
    const run = executeJobCheck(repo);
    // assert.equal(run.stdout, "a.test.ts: test_one\n", run.stderr);
    assert.ok(run.stdout.startsWith("a.test.ts: test_one\nTest output:\n"), run.stdout + run.stderr);
});

test("test_checkJob_prints_nothing_when_the_typescript_test_of_a_failingTest_job_passes", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.test.ts": getBunTest("") });
    storeJobs(repo, createJob(repo, "a.test.ts", WorkType.FailingTest));
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_reports_a_failingTest_file_that_is_gone", { timeout: 120000 }, () => {
    const repo = createJobRepo({});
    storeJobs(repo, createJob(repo, "a.test.ts", WorkType.FailingTest));
    const run = executeJobCheck(repo);
    assert.match(run.stdout, /^a\.test\.ts: /, run.stderr);
});

test("test_checkJob_reports_a_typescript_test_that_passes_its_time_limit", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.test.ts": getBunTest("await new Promise((resolve) => setTimeout(resolve, 60000));") });
    storeJobs(repo, createJob(repo, "a.test.ts", WorkType.FailingTest));
    const run = executeJobCheck(repo);
    // assert.equal(run.stdout, "a.test.ts: test_one\n", run.stderr);
    assert.ok(run.stdout.startsWith("a.test.ts: test_one\nTest output:\n"), run.stdout + run.stderr);
});

test("test_checkJob_reports_a_typescript_test_file_that_does_not_load", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.test.ts": "import \"./nowhere.ts\";\n" });
    storeJobs(repo, createJob(repo, "a.test.ts", WorkType.FailingTest));
    const run = executeJobCheck(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /a\.test\.ts: /);
});

test("test_checkJob_runs_no_typescript_test_for_another_job_type", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.test.ts": getBunTest("throw new Error(\"red\");") });
    storeJobs(repo, createJob(repo, "a.test.ts", WorkType.CodeShape));
    const run = executeJobCheck(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_prints_a_failing_python_test_of_a_failingTest_job", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) });
    storeJobs(repo, createJob(repo, "test_a.py", WorkType.FailingTest));
    const run = executeJobCheck(repo);
    // assert.equal(run.stdout, "test_a.py: test_get_one\n", run.stderr);
    assert.ok(run.stdout.startsWith("test_a.py: test_get_one\nTest output:\n"), run.stdout + run.stderr);
});

test("test_checkJob_reports_a_python_failingTest_file_that_is_gone", { timeout: 120000 }, () => {
    const repo = createJobRepo({});
    storeJobs(repo, createJob(repo, "test_a.py", WorkType.FailingTest));
    assert.equal(executeJobCheck(repo).stdout, "test_a.py: the test file is gone\n");
});

test("test_checkJob_takes_the_two_pick_arguments_of_the_walker", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.ts": "export let counter = 0;\n" });
    storeJobs(repo, createJob(repo, "a.ts", WorkType.TopLevelFileDebt));
    const run = executeJobCheck(repo, "none", "[]", "[]");
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^a\.ts: No global variables/);
});

test("test_checkJob_prints_nothing_when_the_helper_gave_a_failure_reason", () => {
    const run = executeJobCheck("/nowhere", "I cannot repair it.");
    assert.deepEqual([run.status, run.stdout], [0, ""], run.stderr);
});

test("test_checkJob_throws_when_there_is_no_open_job_of_the_walk", () => {
    const repo = createJobRepo({});
    storeJobs(repo);
    const run = executeJobCheck(repo);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /no open job/);
});

test("test_formatFailureLines_keeps_ten_lines", () => {
    assert.deepEqual(formatFailureLines(createNumberedLines(10)), createNumberedLines(10));
});

test("test_formatFailureLines_counts_the_lines_after_nine", () => {
    assert.deepEqual(formatFailureLines(createNumberedLines(11)), [...createNumberedLines(9), "and 2 more"]);
});

test("test_formatFailureLines_cuts_a_long_line_to_200_characters", () => {
    assert.deepEqual(formatFailureLines(["x".repeat(300)]), ["x".repeat(200)]);
});

test("test_formatFailureLines_puts_a_message_with_line_breaks_on_one_line", () => {
    assert.deepEqual(formatFailureLines(["first\n  second"]), ["first second"]);
});
