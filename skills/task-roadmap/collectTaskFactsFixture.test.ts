import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildCreateLines, buildUpdateLine, createFixture, writeLog, writeTaskFile } from "./collectTaskFactsFixture.ts";

// function assertCreateFixtureMakesTheTaskAndTranscriptFolders(): void {
//     // Action: create a fixture.
//     const fixture = createFixture();
//     // Verification: both folders exist.
//     assert.ok(existsSync(fixture.taskFolder));
//     assert.ok(existsSync(fixture.transcriptFolder));
// }

// function assertCreateFixtureLeavesTheRoadmapAndFactsFilesUnwritten(): void {
//     // Action: create a fixture.
//     const fixture = createFixture();
//     // Verification: neither file exists yet.
//     assert.equal(existsSync(fixture.roadmapFile), false);
//     assert.equal(existsSync(fixture.factsFile), false);
// }

// function assertCreateFixtureGivesEachCallItsOwnFolders(): void {
//     // Action: create two fixtures.
//     const firstFixture = createFixture();
//     const secondFixture = createFixture();
//     // Verification: the task folders differ.
//     assert.notEqual(firstFixture.taskFolder, secondFixture.taskFolder);
// }

// function assertWriteTaskFileWritesTheTaskUnderItsNumber(): void {
//     // Setup: a fixture.
//     const fixture = createFixture();
//     // Action: write task 7 as pending.
//     writeTaskFile(fixture, 7, "pending");
//     // Verification: 7.json holds the id as a string and the status.
//     const task = JSON.parse(readFileSync(join(fixture.taskFolder, "7.json"), "utf8"));
//     assert.equal(task.id, "7");
//     assert.equal(task.status, "pending");
// }

// function assertWriteTaskFileHandlesTaskNumberZero(): void {
//     // Setup: a fixture.
//     const fixture = createFixture();
//     // Action: write task 0 as completed.
//     writeTaskFile(fixture, 0, "completed");
//     // Verification: 0.json holds the id "0".
//     const task = JSON.parse(readFileSync(join(fixture.taskFolder, "0.json"), "utf8"));
//     assert.equal(task.id, "0");
// }

// function assertBuildCreateLinesReturnsTheToolUseThenTheToolResult(): void {
//     // Action: build the create lines of task 7.
//     const lines = buildCreateLines(7, "2026-11-14T00:00:00.000Z");
//     // Verification: two lines, an assistant tool use and a user tool result.
//     assert.equal(lines.length, 2);
//     const toolUseLine = JSON.parse(lines[0]!);
//     const toolResultLine = JSON.parse(lines[1]!);
//     assert.equal(toolUseLine.type, "assistant");
//     assert.equal(toolUseLine.message.content[0].name, "TaskCreate");
//     assert.equal(toolResultLine.type, "user");
// }

// function assertBuildCreateLinesPairsTheResultWithTheToolUseId(): void {
//     // Action: build the create lines of task 7.
//     const lines = buildCreateLines(7, "2026-11-14T00:00:00.000Z");
//     // Verification: the result names the id of the tool use.
//     const toolUseId = JSON.parse(lines[0]!).message.content[0].id;
//     assert.equal(JSON.parse(lines[1]!).message.content[0].tool_use_id, toolUseId);
// }

// function assertBuildCreateLinesPutsTheTimeAndTaskNumberInTheLines(): void {
//     // Action: build the create lines of task 7.
//     const lines = buildCreateLines(7, "2026-11-14T00:00:00.000Z");
//     // Verification: both lines hold the time and the result holds the task number.
//     assert.equal(JSON.parse(lines[0]!).timestamp, "2026-11-14T00:00:00.000Z");
//     assert.equal(JSON.parse(lines[1]!).timestamp, "2026-11-14T00:00:00.000Z");
//     assert.ok(JSON.parse(lines[1]!).message.content[0].content.includes("#7"));
// }

// function assertBuildUpdateLineHoldsTheTaskIdAndStatus(): void {
//     // Action: build an update line for task 7.
//     const line = JSON.parse(buildUpdateLine(7, "in_progress", "2026-11-14T00:00:00.000Z"));
//     // Verification: the tool use updates task "7" to in_progress at that time.
//     assert.equal(line.timestamp, "2026-11-14T00:00:00.000Z");
//     assert.equal(line.message.content[0].name, "TaskUpdate");
//     assert.equal(line.message.content[0].input.taskId, "7");
//     assert.equal(line.message.content[0].input.status, "in_progress");
// }

// function assertWriteLogWritesOneLinePerEntryWithALastLineBreak(): void {
//     // Setup: a fixture.
//     const fixture = createFixture();
//     // Action: write a log with two lines.
//     writeLog(fixture, "aaaaaaaa-1111", ["first", "second"]);
//     // Verification: the file holds both lines and ends with a line break.
//     assert.equal(readFileSync(join(fixture.transcriptFolder, "aaaaaaaa-1111.jsonl"), "utf8"), "first\nsecond\n");
// }

// function assertWriteLogWithNoLinesWritesOneLineBreak(): void {
//     // Setup: a fixture.
//     const fixture = createFixture();
//     // Action: write a log with no lines.
//     writeLog(fixture, "bbbbbbbb-2222", []);
//     // Verification: the file holds only a line break.
//     assert.equal(readFileSync(join(fixture.transcriptFolder, "bbbbbbbb-2222.jsonl"), "utf8"), "\n");
// }

// test("test_create_fixture_makes_the_task_and_transcript_folders", assertCreateFixtureMakesTheTaskAndTranscriptFolders);
// test("test_create_fixture_leaves_the_roadmap_and_facts_files_unwritten", assertCreateFixtureLeavesTheRoadmapAndFactsFilesUnwritten);
// test("test_create_fixture_gives_each_call_its_own_folders", assertCreateFixtureGivesEachCallItsOwnFolders);
// test("test_write_task_file_writes_the_task_under_its_number", assertWriteTaskFileWritesTheTaskUnderItsNumber);
// test("test_write_task_file_handles_task_number_zero", assertWriteTaskFileHandlesTaskNumberZero);
// test("test_build_create_lines_returns_the_tool_use_then_the_tool_result", assertBuildCreateLinesReturnsTheToolUseThenTheToolResult);
// test("test_build_create_lines_pairs_the_result_with_the_tool_use_id", assertBuildCreateLinesPairsTheResultWithTheToolUseId);
// test("test_build_create_lines_puts_the_time_and_task_number_in_the_lines", assertBuildCreateLinesPutsTheTimeAndTaskNumberInTheLines);
// test("test_build_update_line_holds_the_task_id_and_status", assertBuildUpdateLineHoldsTheTaskIdAndStatus);
// test("test_write_log_writes_one_line_per_entry_with_a_last_line_break", assertWriteLogWritesOneLinePerEntryWithALastLineBreak);
// test("test_write_log_with_no_lines_writes_one_line_break", assertWriteLogWithNoLinesWritesOneLineBreak);