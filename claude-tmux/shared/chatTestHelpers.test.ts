// No test, because the function starts tmux, claude, a network call or a live model:
// - startPane
// - startFakeHandoffChat
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname } from "node:path";
import { makeTemporaryFolder, runInBun } from "./chatTestHelpers.ts";

function assert_runInBun_returns_the_printed_text_in_stdout() {
    // Run code that prints one word.
    const result = runInBun(`process.stdout.write("hello")`);
    // The stdout holds that word.
    assert.equal(result.stdout, "hello");
}
test("test_runInBun_returns_the_printed_text_in_stdout", assert_runInBun_returns_the_printed_text_in_stdout);

function assert_runInBun_returns_status_zero_when_the_code_succeeds() {
    // Run code that does nothing.
    const result = runInBun("");
    // The status is zero.
    assert.equal(result.status, 0);
}
test("test_runInBun_returns_status_zero_when_the_code_succeeds", assert_runInBun_returns_status_zero_when_the_code_succeeds);

function assert_runInBun_returns_the_exit_status_of_the_code() {
    // Run code that exits with status 3.
    const result = runInBun("process.exit(3)");
    // The status is 3.
    assert.equal(result.status, 3);
}
test("test_runInBun_returns_the_exit_status_of_the_code", assert_runInBun_returns_the_exit_status_of_the_code);

function assert_runInBun_returns_a_thrown_error_in_stderr() {
    // Run code that throws an error with a known message.
    const result = runInBun(`throw new Error("boom-marker")`);
    // The status is not zero and stderr holds the message.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /boom-marker/);
}
test("test_runInBun_returns_a_thrown_error_in_stderr", assert_runInBun_returns_a_thrown_error_in_stderr);

function assert_runInBun_sets_BUN_JSC_useTailCalls_to_zero() {
    // Run code that prints the variable.
    const result = runInBun(`process.stdout.write(String(process.env.BUN_JSC_useTailCalls))`);
    // The value is "0".
    assert.equal(result.stdout, "0");
}
test("test_runInBun_sets_BUN_JSC_useTailCalls_to_zero", assert_runInBun_sets_BUN_JSC_useTailCalls_to_zero);

function assert_runInBun_runs_in_the_claude_tmux_folder() {
    // Run code that prints the working folder.
    const result = runInBun(`process.stdout.write(process.cwd())`);
    // The folder is the parent of the shared folder.
    assert.equal(result.stdout, dirname(import.meta.dirname));
}
test("test_runInBun_runs_in_the_claude_tmux_folder", assert_runInBun_runs_in_the_claude_tmux_folder);

function assert_makeTemporaryFolder_returns_an_existing_folder() {
    // Make a folder.
    const folder = makeTemporaryFolder();
    // The path exists and is a folder.
    assert.equal(statSync(folder).isDirectory(), true);
}
test("test_makeTemporaryFolder_returns_an_existing_folder", assert_makeTemporaryFolder_returns_an_existing_folder);

function assert_makeTemporaryFolder_returns_an_empty_folder() {
    // Make a folder.
    const folder = makeTemporaryFolder();
    // The folder holds no entries.
    assert.deepEqual(readdirSync(folder), []);
}
test("test_makeTemporaryFolder_returns_an_empty_folder", assert_makeTemporaryFolder_returns_an_empty_folder);

function assert_makeTemporaryFolder_puts_the_folder_in_the_system_temporary_folder() {
    // Make a folder.
    const folder = makeTemporaryFolder();
    // The parent of the folder is the system temporary folder.
    assert.equal(dirname(folder), tmpdir());
    assert.match(basename(folder), /^claude-tmux-shared-/);
}
test("test_makeTemporaryFolder_puts_the_folder_in_the_system_temporary_folder", assert_makeTemporaryFolder_puts_the_folder_in_the_system_temporary_folder);

function assert_makeTemporaryFolder_returns_a_different_folder_each_call() {
    // Make two folders.
    const firstFolder = makeTemporaryFolder();
    const secondFolder = makeTemporaryFolder();
    // The paths differ.
    assert.notEqual(firstFolder, secondFolder);
}
test("test_makeTemporaryFolder_returns_a_different_folder_each_call", assert_makeTemporaryFolder_returns_a_different_folder_each_call);
