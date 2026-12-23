import { test } from "node:test";
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo, getBunTest, getCleanSource, getPythonTest } from "./checkJobTestHelpers.ts";
import { buildLongFailingTests, listLostErrors, readFailureOutput } from "./failureOutputTestHelpers.ts";
import { buildFailureFields, trimFailureOutput } from "./printWorkInstructions.ts";

test("test_buildFailureFields_gives_the_output_of_a_failing_python_test", { timeout: 120000 }, () => {
    const output = readFailureOutput({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) }, "test_a.py");
    assert.match(output, /AssertionError/);
    assert.match(output, /test_get_one/);
});

test("test_buildFailureFields_gives_the_load_error_of_a_python_test_file", { timeout: 120000 }, () => {
    const output = readFailureOutput({ "test_a.py": "import gone_module\n" }, "test_a.py");
    assert.match(output, /No module named 'gone_module'/);
});

test("test_buildFailureFields_gives_the_output_of_a_failing_typescript_test", { timeout: 120000 }, () => {
    const output = readFailureOutput({ "a.test.ts": getBunTest('throw new Error("{tmp} `x` {failureOutput}");') }, "a.test.ts");
    assert.ok(output.includes("{tmp} `x` {failureOutput}"), output);
});

test("test_buildFailureFields_keeps_each_error_of_20_long_python_failures", { timeout: 120000 }, () => {
    const output = readFailureOutput({ "test_a.py": buildLongFailingTests(20) }, "test_a.py");
    assert.deepEqual(listLostErrors(output, 20), []);
    assert.ok(Buffer.byteLength(output) <= 16000, String(Buffer.byteLength(output)));
});

test("test_buildFailureFields_keeps_each_error_of_20_long_pytest_failures", { timeout: 120000 }, () => {
    const output = readFailureOutput({ "test_a.py": `import pytest\n\n\n${buildLongFailingTests(20)}` }, "test_a.py");
    assert.deepEqual(listLostErrors(output, 20), []);
});

test("test_buildFailureFields_reads_the_file_again_after_a_change", { timeout: 120000 }, () => {
    const repo = createJobRepo({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) });
    const job = createJob(repo, "test_a.py", WorkType.FailingTest);
    assert.match(buildFailureFields(repo, job).failureOutput, /FAILED/);
    writeFileSync(join(repo, "test_a.py"), getPythonTest(1));
    assert.match(buildFailureFields(repo, job).failureOutput, /^OK/m);
});

test("test_buildFailureFields_says_that_a_test_run_did_not_end", { timeout: 120000 }, () => {
    const output = readFailureOutput({ "test_a.py": "import time\n\n\ndef test_slow():\n    time.sleep(60)\n" }, "test_a.py", 1000);
    assert.match(output, /The test run did not end in 1 seconds\./);
});

test("test_buildFailureFields_says_that_the_test_file_is_gone", () => {
    const repo = createJobRepo({ "a.test.ts": "" });
    const job = createJob(repo, "a.test.ts", WorkType.FailingTest);
    rmSync(job.filePath);
    assert.equal(buildFailureFields(repo, job).failureOutput, "a.test.ts: the test file is gone");
});

test("test_buildFailureFields_gives_no_field_for_a_job_of_another_type", () => {
    const repo = createJobRepo({});
    assert.deepEqual(buildFailureFields(repo, createJob(repo, "a.ts", WorkType.Other)), {});
});

test("test_trimFailureOutput_keeps_a_short_output", () => {
    assert.equal(trimFailureOutput("short"), "short");
});

test("test_trimFailureOutput_keeps_the_end_of_a_long_output", () => {
    const trimmed = trimFailureOutput(`START\n${"é é\n".repeat(20000)}END`);
    assert.ok(trimmed.endsWith("END"));
    assert.match(trimmed, /\[\.\.\. \d+ bytes cut \.\.\.\]/);
    assert.ok(Buffer.byteLength(trimmed) <= 15100, String(Buffer.byteLength(trimmed)));
});

test("test_trimFailureOutput_keeps_an_early_bun_error_before_long_print_text", () => {
    const trimmed = trimFailureOutput(`error: EARLY\n(fail) first [1ms]\n${"noise\n".repeat(10000)}END`);
    assert.ok(trimmed.includes("error: EARLY"));
    assert.ok(trimmed.endsWith("END"));
});
