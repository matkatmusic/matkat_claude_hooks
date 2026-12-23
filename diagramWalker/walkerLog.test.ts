import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { executeWalkerRaw } from "./walkDiagramTestHelpers.ts";
import { assertLinesInOrder, createLoggedWalk, listTextLines, readLogTexts } from "./walkerLogTestHelpers.ts";

test("test_a_start_call_logs_its_values_and_the_printed_text", () => {
    const walk = createLoggedWalk();
    const run = executeWalkerRaw(["start", walk.diagramPath, "test", "word=two\nlines"], walk.folder);
    assert.equal(run.status, 0, run.stderr);
    const texts = readLogTexts(walk.logPath);
    assertLinesInOrder(texts, [`call: start ${walk.diagramPath} test word=two`, "lines", ...listTextLines(run.stdout)]);
});

test("test_a_next_call_is_added_after_the_start_call", () => {
    const walk = createLoggedWalk();
    executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    const run = executeWalkerRaw(["next", "test", "B_WORK"], walk.folder);
    assert.equal(run.status, 0, run.stderr);
    assertLinesInOrder(readLogTexts(walk.logPath), [`call: start ${walk.diagramPath} test word=a`, "call: next test B_WORK", ...listTextLines(run.stdout)]);
});

test("test_the_stdout_of_the_walker_is_the_same_as_without_a_log", () => {
    // Today the walker prints exactly these lines for a long stop text.
    const walk = createLoggedWalk();
    const run = executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    const expected = `block: B_WORK\nstop: agent\nfile: ${walk.stopFilePath}\nRead the file with the Read tool, 200 lines at a time: give offset and limit in each read, until you reach the end of the file.\n`;
    assert.equal(run.stdout, expected);
    assert.equal(run.stderr, "");
    // The chat reads the stop file, so the log holds its text too.
    const stopText = readFileSync(walk.stopFilePath, "utf8");
    assertLinesInOrder(readLogTexts(walk.logPath), listTextLines(stopText));
});

test("test_a_run_chat_gets_the_stop_text_unchanged_on_stdout", () => {
    // A run chat has a print limit: stdout is the stop text of the file.
    const walk = createLoggedWalk();
    process.env.CLAUDE_HOOKS_WALKER_INLINE_LIMIT = "25000";
    const run = executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    delete process.env.CLAUDE_HOOKS_WALKER_INLINE_LIMIT;
    assert.equal(run.stdout, readFileSync(walk.stopFilePath, "utf8"));
    assert.equal(run.stderr, "");
});

test("test_a_command_block_logs_its_command_line_and_output", () => {
    const walk = createLoggedWalk();
    executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    assertLinesInOrder(readLogTexts(walk.logPath), ["command: bun lines.ts hello", "hello", "command exit: 0"]);
});

test("test_a_failed_command_logs_its_output_and_the_error_of_the_walker", () => {
    const walk = createLoggedWalk("bun fails.ts");
    const run = executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    assert.notEqual(run.status, 0);
    assertLinesInOrder(readLogTexts(walk.logPath), ["command: bun fails.ts", "out text", "error text", "command exit: 3", "error: The command ended with exit code 3: bun fails.ts"]);
});

test("test_a_log_that_cannot_be_written_stops_the_walker", () => {
    const walk = createLoggedWalk();
    mkdirSync(walk.logPath, { recursive: true });
    const run = executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /EISDIR/);
    assert.ok(!existsSync(walk.runPath));
});
