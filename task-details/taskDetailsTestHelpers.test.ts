#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { containsLineStartingWith, createHomeWithTask, getTaskListId } from "./taskDetailsTestHelpers.ts";

// function assertHomeHoldsTheTaskFile() {
//     // Action: make a temp home with task 7.
//     const home = createHomeWithTask("7", { id: "7" });
//     // Verify: the task list folder holds the task as JSON.
//     const taskText = readFileSync(`${home}/.claude/tasks/${getTaskListId()}/7.json`, "utf8");
//     assert.deepEqual(JSON.parse(taskText), { id: "7" });
// }

// function assertLinePrefixIsFoundOnlyAtLineStart() {
//     // Setup: two lines.
//     const lines = ["blocks: (none)", "metadata: id:"];
//     // Verify: a prefix matches at a line start only.
//     assert.ok(containsLineStartingWith(lines, "blocks:"));
//     assert.ok(!containsLineStartingWith(lines, "id:"));
// }

// function main() {
//     test("test_home_holds_the_task_file", assertHomeHoldsTheTaskFile);
//     test("test_line_prefix_is_found_only_at_line_start", assertLinePrefixIsFoundOnlyAtLineStart);
// }

// if (import.meta.main) {
//     main();
// }
