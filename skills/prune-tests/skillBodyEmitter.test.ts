import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { createKeptLogText, emitBody, executePrintedCommands, listWorkflowChunkText } from "./emitterTestHelpers.ts";
import { listTestsInFile } from "./listTests.ts";
import { parseMaxAgents } from "./skillBodyEmitter.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";

test("test_a_long_file_gives_the_stop_body_and_no_workflow_file", () => {
    // Step: 151 lines. The run stops before any output is made.
    const emitted = emitBody({ "long.test.ts": "run();\n".repeat(151) });
    assert.match(emitted.body, /long\.test\.ts/);
    assert.match(emitted.body, /\/clear-debt-ratchet/);
    assert.equal(existsSync(`${emitted.repoRoot}/.claude_hooks`), false);
});

test("test_a_max_agents_value_that_is_not_a_whole_number_above_0_throws", () => {
    // Step: empty, zero, a word and a folder name all stop the run.
    for (const typedText of ["", "0", "five", "5 skills", "-1"])
        assert.throws(parseMaxAgents.bind(null, typedText), /\/prune-tests/);
    assert.equal(parseMaxAgents(" 5\n"), 5);
});

test("test_an_empty_kept_log_puts_all_files_in_chunks", () => {
    // Step: both files are in the workflow script.
    const emitted = emitBody({ "a.test.ts": "test('a', () => one());\n", "b.test.ts": "test('b', () => two());\n" });
    assert.ok(emitted.body.includes(`{"scriptPath":"${emitted.scriptPath}"}`));
    assert.match(listWorkflowChunkText(emitted), /a\.test\.ts.*b\.test\.ts|b\.test\.ts.*a\.test\.ts/);
});

test("test_a_full_kept_log_gives_a_body_with_no_workflow_step", () => {
    // Step: the only test was kept and did not change.
    const source = "test('a', () => one());\n";
    const fingerprint = listTestsInFile(createRepo({ "a.test.ts": source }), "a.test.ts").tests[0].fingerprint;
    const emitted = emitBody({ "a.test.ts": source, ".claude/prune-tests-kept.json": createKeptLogText("a", fingerprint) });
    assert.doesNotMatch(emitted.body, /scriptPath/);
    assert.equal(existsSync(emitted.scriptPath), false);
});

test("test_an_exact_copy_is_written_to_the_verdicts_and_not_given_to_an_agent", () => {
    // Step: two files with the same body and no import.
    const emitted = emitBody({ "a.test.ts": "test('first', () => one());\n", "b.test.ts": "test('second', () => one());\n" });
    const copies = JSON.parse(readFileSync(emitted.duplicatesPath, "utf8"));
    assert.equal(copies.length, 1);
    assert.equal(copies[0].testname, "second");
    assert.doesNotMatch(listWorkflowChunkText(emitted), /"second"/);
});

test("test_the_printed_commands_turn_the_copy_off_and_write_the_kept_log", () => {
    // Step: only the copy has a verdict, as when each agent dies.
    const emitted = emitBody({ "a.test.ts": "test('first', () => one());\n", "b.test.ts": "test('second', () => one());\n" });
    assert.equal(executePrintedCommands(emitted.body), 3);
    assert.equal(readFileSync(`${emitted.repoRoot}/b.test.ts`, "utf8"), "// test('second', () => one());\n");
    assert.equal(readFileSync(`${emitted.repoRoot}/a.test.ts`, "utf8"), "test('first', () => one());\n");
    assert.deepEqual(JSON.parse(readFileSync(`${emitted.repoRoot}/.claude/prune-tests-kept.json`, "utf8")), []);
});

// Turned off: the full list moved from the body to not-read.txt.
// test("test_a_test_that_is_not_read_is_in_the_body", () => {
//     // Step: the user sees the file, the line and the reason.
//     const emitted = emitBody({ "a.test.ts": "test.skip('x', () => {});\n" });
//     assert.match(emitted.body, /a\.test\.ts:1.*test\.skip form/);
// });

test("test_steps_2_to_4_run_two_times_give_the_same_end_state", () => {
    // Step: the second run finds the copy already off. It succeeds and changes nothing.
    const emitted = emitBody({ "a.test.ts": "test('first', () => one());\n", "b.test.ts": "test('second', () => one());\n" });
    executePrintedCommands(emitted.body);
    const turnedOff = readFileSync(`${emitted.repoRoot}/b.test.ts`, "utf8");
    executePrintedCommands(emitted.body);
    executePrintedCommands(emitted.body);
    assert.equal(readFileSync(`${emitted.repoRoot}/b.test.ts`, "utf8"), turnedOff);
    assert.doesNotMatch(readFileSync(`${emitted.repoRoot}/.claude_hooks/prune-tests/s1/not-used.txt`, "utf8"), /second/);
});

test("test_a_describe_call_is_not_counted_as_a_not_read_test", () => {
    // Step: the test inside the block is listed, so nothing is not read.
    const emitted = emitBody({ "a.test.ts": "describe('group', () => {\n    test('a', () => one());\n});\n" });
    assert.match(emitted.body, /not read \(0\)/);
});

test("test_the_chunk_list_is_saved_in_the_output_folder", () => {
    // Step: one test gives one chunk of one file.
    const emitted = emitBody({ "a.test.ts": "test('a', () => one());\n" });
    const chunks = JSON.parse(readFileSync(`${emitted.repoRoot}/.claude_hooks/prune-tests/s1/chunks.json`, "utf8"));
    assert.deepEqual(chunks, [{ files: [{ file: "a.test.ts", titles: ["a"] }] }]);
});

test("test_the_body_counts_the_not_read_tests_by_reason_and_names_the_full_list", () => {
    // Step: two tests with one reason give one count line.
    const emitted = emitBody({ "a.test.ts": "test.skip('x', () => {});\ntest.skip('y', () => {});\n" });
    const listPath = `${emitted.repoRoot}/.claude_hooks/prune-tests/s1/not-read.txt`;
    assert.match(emitted.body, /test\.skip form: 2/);
    assert.ok(emitted.body.includes(listPath));
    assert.doesNotMatch(emitted.body, /a\.test\.ts:1/);
    assert.match(readFileSync(listPath, "utf8"), /a\.test\.ts:1.*test\.skip form\n.*a\.test\.ts:2.*test\.skip form/);
});
