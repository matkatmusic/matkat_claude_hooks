import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listFailingTestLines } from "./listFailingTests.ts";
import { createCountingRepo, executeListProgram } from "./listFailingTestsTestHelpers.ts";

test("test_failing_test_lines_hold_the_file_and_the_name_without_the_time", () => {
    const output = "bun test v1.4.4\n\nsrc/cart.test.ts:\n1 | x\nAssertionError: Expected values to be strictly equal:\n(fail) test_adds_prices [10.88ms]\n\n 1 pass\n 1 fail\n";
    assert.deepEqual(listFailingTestLines(output), ["src/cart.test.ts: test_adds_prices"]);
});

test("test_failing_test_lines_use_the_file_header_before_each_failure", () => {
    const output = "a.test.ts:\n(fail) first [1.00ms]\n(pass) fine [1.00ms]\nb.test.ts:\n(fail) outer > second [20056.81ms]\n";
    assert.deepEqual(listFailingTestLines(output), ["a.test.ts: first", "b.test.ts: outer > second"]);
});

test("test_failing_test_lines_are_empty_when_all_tests_pass", () => {
    assert.deepEqual(listFailingTestLines("a.test.ts:\n(pass) fine [1.00ms]\n\n 1 pass\n 0 fail\n"), []);
});

test("test_failing_test_lines_throw_for_a_failure_before_any_file_header", () => {
    function listLinesWithNoHeader(): void {
        listFailingTestLines("(fail) lost [1.00ms]\n");
    }
    assert.throws(listLinesWithNoHeader, /no file header/);
});

test("test_list_failing_tests_program_prints_each_failing_test_and_exits_with_0", () => {
    const repo = mkdtempSync(join(tmpdir(), "failing-tests-repo-"));
    writeFileSync(join(repo, "package.json"), '{ "scripts": { "test": "bun test" } }');
    writeFileSync(join(repo, "a.test.ts"), 'import { test } from "bun:test";\ntest("test_red", () => { throw new Error("red"); });\ntest("test_green", () => {});\n');
    const run = spawnSync("bun", [join(import.meta.dirname, "listFailingTests.ts"), repo], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, "a.test.ts: test_red\n");
});

test("test_list_failing_tests_program_prints_nothing_when_all_tests_pass", () => {
    const repo = mkdtempSync(join(tmpdir(), "failing-tests-repo-"));
    writeFileSync(join(repo, "package.json"), '{ "scripts": { "test": "bun test" } }');
    writeFileSync(join(repo, "a.test.ts"), 'import { test } from "bun:test";\ntest("test_green", () => {});\n');
    const run = spawnSync("bun", [join(import.meta.dirname, "listFailingTests.ts"), repo], { encoding: "utf8" });
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});

test("test_list_failing_tests_program_runs_no_test_when_no_file_changed", () => {
    const repo = createCountingRepo();
    executeListProgram(repo);
    const secondRun = executeListProgram(repo);
    assert.equal(readFileSync(join(repo, "runs.log"), "utf8"), "x");
    assert.equal(secondRun.stdout, "a.test.ts: test_red\n");
});

test("test_list_failing_tests_program_runs_again_after_a_file_changed", () => {
    const repo = createCountingRepo();
    executeListProgram(repo);
    writeFileSync(join(repo, "b.ts"), "export const added = 1;\n");
    executeListProgram(repo);
    assert.equal(readFileSync(join(repo, "runs.log"), "utf8"), "xx");
});

test("test_list_failing_tests_program_fails_when_the_tests_did_not_run", () => {
    const repo = mkdtempSync(join(tmpdir(), "failing-tests-repo-"));
    writeFileSync(join(repo, "package.json"), '{ "scripts": { "test": "bun test" } }');
    writeFileSync(join(repo, "a.test.ts"), 'import "./nowhere.ts";\n');
    const run = spawnSync("bun", [join(import.meta.dirname, "listFailingTests.ts"), repo], { encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /did not run/);
});
