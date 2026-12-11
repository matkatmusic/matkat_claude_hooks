#!/usr/bin/env bun
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { getLastStdoutLine, getMainCheckout, getProgrammingDir, getScriptPath } from "./newWorktreeTestHelpers.ts";

// function assert_getMainCheckout_returns_claude_hooks_folder_under_home(): void {
//     // Call the function.
//     const mainCheckout = getMainCheckout();
//     // The result must be the claude_hooks folder inside the Programming folder of the home folder.
//     assert.equal(mainCheckout, `${homedir()}/Programming/dotfiles/claude/claude_hooks`);
// }

// function assert_getMainCheckout_returns_absolute_path_without_trailing_slash(): void {
//     // Call the function.
//     const mainCheckout = getMainCheckout();
//     // The path must start at the root and must not end with a slash.
//     assert.ok(mainCheckout.startsWith("/"));
//     assert.ok(!mainCheckout.endsWith("/"));
// }

// function assert_getScriptPath_points_to_newWorktree_script_in_main_checkout(): void {
//     // Call the function.
//     const scriptPath = getScriptPath();
//     // The result must be the newWorktree.sh file inside the worktreeSetup folder of the main checkout.
//     assert.equal(scriptPath, `${getMainCheckout()}/worktreeSetup/newWorktree.sh`);
// }

// function assert_getScriptPath_points_to_existing_file(): void {
//     // Call the function.
//     const scriptPath = getScriptPath();
//     // The file must exist on disk.
//     assert.ok(existsSync(scriptPath));
// }

// function assert_getProgrammingDir_returns_programming_folder_under_home(): void {
//     // Call the function.
//     const programmingDir = getProgrammingDir();
//     // The result must be the Programming folder of the home folder.
//     assert.equal(programmingDir, `${homedir()}/Programming`);
// }

// function assert_getLastStdoutLine_returns_last_line_of_many(): void {
//     // Give the function three lines.
//     const lastLine = getLastStdoutLine("first\nsecond\nthird\n");
//     // The result must be the third line.
//     assert.equal(lastLine, "third");
// }

// function assert_getLastStdoutLine_returns_only_line_when_there_is_one(): void {
//     // Give the function one line with no line break.
//     const lastLine = getLastStdoutLine("only");
//     // The result must be that line.
//     assert.equal(lastLine, "only");
// }

// function assert_getLastStdoutLine_ignores_many_trailing_line_breaks(): void {
//     // Give the function a line followed by many line breaks and spaces.
//     const lastLine = getLastStdoutLine("first\nsecond\n\n\n  \n");
//     // The result must be the last line that has text.
//     assert.equal(lastLine, "second");
// }

// function assert_getLastStdoutLine_returns_empty_string_for_empty_input(): void {
//     // Give the function an empty string.
//     const lastLine = getLastStdoutLine("");
//     // The result must be an empty string.
//     assert.equal(lastLine, "");
// }

// function assert_getLastStdoutLine_keeps_leading_spaces_of_last_line(): void {
//     // Give the function a last line that starts with spaces.
//     const lastLine = getLastStdoutLine("first\n  indented\n");
//     // The spaces at the start must stay.
//     assert.equal(lastLine, "  indented");
// }

// function registerGetMainCheckoutTests(): void {
//     test("test_getMainCheckout_returns_claude_hooks_folder_under_home", assert_getMainCheckout_returns_claude_hooks_folder_under_home);
//     test("test_getMainCheckout_returns_absolute_path_without_trailing_slash", assert_getMainCheckout_returns_absolute_path_without_trailing_slash);
// }

// function registerGetScriptPathTests(): void {
//     test("test_getScriptPath_points_to_newWorktree_script_in_main_checkout", assert_getScriptPath_points_to_newWorktree_script_in_main_checkout);
//     test("test_getScriptPath_points_to_existing_file", assert_getScriptPath_points_to_existing_file);
// }

// function registerGetProgrammingDirTests(): void {
//     test("test_getProgrammingDir_returns_programming_folder_under_home", assert_getProgrammingDir_returns_programming_folder_under_home);
// }

// function registerGetLastStdoutLineTests(): void {
//     test("test_getLastStdoutLine_returns_last_line_of_many", assert_getLastStdoutLine_returns_last_line_of_many);
//     test("test_getLastStdoutLine_returns_only_line_when_there_is_one", assert_getLastStdoutLine_returns_only_line_when_there_is_one);
//     test("test_getLastStdoutLine_ignores_many_trailing_line_breaks", assert_getLastStdoutLine_ignores_many_trailing_line_breaks);
//     test("test_getLastStdoutLine_returns_empty_string_for_empty_input", assert_getLastStdoutLine_returns_empty_string_for_empty_input);
//     test("test_getLastStdoutLine_keeps_leading_spaces_of_last_line", assert_getLastStdoutLine_keeps_leading_spaces_of_last_line);
// }

// function main(): void {
//     describe("getMainCheckout", registerGetMainCheckoutTests);
//     describe("getScriptPath", registerGetScriptPathTests);
//     describe("getProgrammingDir", registerGetProgrammingDirTests);
//     describe("getLastStdoutLine", registerGetLastStdoutLineTests);
// }

// if (import.meta.main) {
//     main();
// }
