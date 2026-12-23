import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getBunTest, getCleanSource, getPythonTest } from "./checkJobTestHelpers.ts";
import { executeRelease, createReleaseRepo, readAttentionEntries } from "./releaseWorkTestHelpers.ts";
import { printInstructions, createPoolRepo, writeJobOfType } from "./printWorkInstructionsTestHelpers.ts";
import { readFailingCheck, getSleepingTestFiles } from "./repairRoundOutputTestHelpers.ts";

test("test_checkJob_prints_the_output_of_a_failing_python_test_after_the_names", { timeout: 120000 }, () => {
    const stdout = readFailingCheck({ "a.py": getCleanSource(), "test_a.py": getPythonTest(2) }, "test_a.py");
    assert.ok(stdout.startsWith("test_a.py: test_get_one\nTest output:\n"), stdout);
    assert.match(stdout, /AssertionError/);
});

test("test_checkJob_prints_the_output_of_a_failing_typescript_test", { timeout: 120000 }, () => {
    const stdout = readFailingCheck({ "a.test.ts": getBunTest('throw new Error("BUN_ERROR");') }, "a.test.ts");
    assert.match(stdout, /Test output:\n[\s\S]*error: BUN_ERROR/);
});

test("test_checkJob_prints_a_debt_failure_and_a_test_output_together", { timeout: 120000 }, () => {
    const stdout = readFailingCheck({ "a.py": "def get_one(\n", "b.py": getCleanSource(), "test_a.py": "from b import get_one\n\n\ndef test_get_one():\n    x: int = 'text'\n    assert get_one() == 2\n" }, "test_a.py");
    assert.match(stdout, /test_a\.py: .*\(/);
    assert.match(stdout, /Test output:/);
});

test("test_checkJob_output_of_20_long_failures_stays_under_the_inline_limit", { timeout: 120000 }, () => {
    const tests: string[] = [];
    for (let index = 0; index < 20; index += 1)
        tests.push(`def test_${index}():\n    assert False, "${"x".repeat(3000)}"\n`);
    const stdout = readFailingCheck({ "test_a.py": tests.join("\n\n") }, "test_a.py");
    assert.ok(Buffer.byteLength(stdout) < 20000, String(Buffer.byteLength(stdout)));
});

test("test_checkJob_uses_the_time_limit_of_the_test_script", { timeout: 120000 }, () => {
    const stdout = readFailingCheck(getSleepingTestFiles("bun test --timeout=100"), "a.test.ts");
    assert.match(stdout, /timed out after 100ms/);
});

test("test_checkJob_keeps_the_bun_time_limit_when_the_script_names_none", { timeout: 120000 }, () => {
    assert.equal(readFailingCheck(getSleepingTestFiles("bun test"), "a.test.ts"), "");
});

test("test_printWorkInstructions_gives_a_slow_test_the_time_limit_of_the_test_script", { timeout: 120000 }, () => {
    const poolRepo = createPoolRepo({ "a.ts": getBunTest("await Bun.sleep(300);"), "package.json": '{"scripts": {"test": "bun test --timeout 100"}}' });
    writeJobOfType(poolRepo, WorkType.FailingTest);
    assert.match(printInstructions(poolRepo).stdout, /timed out after 100ms/);
});

test("test_printWorkInstructions_puts_the_output_below_the_test_output_line", { timeout: 120000 }, () => {
    const poolRepo = createPoolRepo({ "a.ts": getBunTest('throw new Error("{tmp} `x` {workLines}");') });
    writeJobOfType(poolRepo, WorkType.FailingTest);
    const run = printInstructions(poolRepo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes("Test output:\nbun test"), run.stdout);
    assert.ok(run.stdout.includes("{tmp} `x` {workLines}"), run.stdout);
});

test("test_releaseWork_keeps_the_test_output_out_of_the_attention_list", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.FailingTest);
    executeRelease(repo, ["[]", "[]", "a.test.ts: test_one\nTest output:\nLONG OUTPUT"]);
    assert.deepEqual(readAttentionEntries(repo), [`${join(repo, "a_b.ts")}\tfailingTest\ta.test.ts: test_one`]);
});
