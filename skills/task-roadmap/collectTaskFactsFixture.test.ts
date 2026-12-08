import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildCreateLines, buildOldEntry, buildUpdateLine, createFixture, runCollect, writeLog, writeOldRoadmap, writeTaskFile } from "./collectTaskFactsFixture.ts";

function assertCreateFixtureMakesTheTaskAndTranscriptFolders(): void {
    // Action: create a fixture.
    const fixture = createFixture();
    // Verification: both folders exist.
    assert.ok(existsSync(fixture.taskFolder));
    assert.ok(existsSync(fixture.transcriptFolder));
}

function assertCreateFixtureLeavesTheRoadmapAndFactsFilesUnwritten(): void {
    // Action: create a fixture.
    const fixture = createFixture();
    // Verification: neither file exists yet.
    assert.equal(existsSync(fixture.roadmapFile), false);
    assert.equal(existsSync(fixture.factsFile), false);
}

function assertCreateFixtureGivesEachCallItsOwnFolders(): void {
    // Action: create two fixtures.
    const firstFixture = createFixture();
    const secondFixture = createFixture();
    // Verification: the task folders differ.
    assert.notEqual(firstFixture.taskFolder, secondFixture.taskFolder);
}

function assertWriteTaskFileWritesTheTaskUnderItsNumber(): void {
    // Setup: a fixture.
    const fixture = createFixture();
    // Action: write task 7 as pending.
    writeTaskFile(fixture, 7, "pending");
    // Verification: 7.json holds the id as a string and the status.
    const task = JSON.parse(readFileSync(join(fixture.taskFolder, "7.json"), "utf8"));
    assert.equal(task.id, "7");
    assert.equal(task.status, "pending");
}

function assertWriteTaskFileHandlesTaskNumberZero(): void {
    // Setup: a fixture.
    const fixture = createFixture();
    // Action: write task 0 as completed.
    writeTaskFile(fixture, 0, "completed");
    // Verification: 0.json holds the id "0".
    const task = JSON.parse(readFileSync(join(fixture.taskFolder, "0.json"), "utf8"));
    assert.equal(task.id, "0");
}

function assertBuildCreateLinesReturnsTheToolUseThenTheToolResult(): void {
    // Action: build the create lines of task 7.
    const lines = buildCreateLines(7, "2026-11-14T00:00:00.000Z");
    // Verification: two lines, an assistant tool use and a user tool result.
    assert.equal(lines.length, 2);
    const toolUseLine = JSON.parse(lines[0]!);
    const toolResultLine = JSON.parse(lines[1]!);
    assert.equal(toolUseLine.type, "assistant");
    assert.equal(toolUseLine.message.content[0].name, "TaskCreate");
    assert.equal(toolResultLine.type, "user");
}

function assertBuildCreateLinesPairsTheResultWithTheToolUseId(): void {
    // Action: build the create lines of task 7.
    const lines = buildCreateLines(7, "2026-11-14T00:00:00.000Z");
    // Verification: the result names the id of the tool use.
    const toolUseId = JSON.parse(lines[0]!).message.content[0].id;
    assert.equal(JSON.parse(lines[1]!).message.content[0].tool_use_id, toolUseId);
}

function assertBuildCreateLinesPutsTheTimeAndTaskNumberInTheLines(): void {
    // Action: build the create lines of task 7.
    const lines = buildCreateLines(7, "2026-11-14T00:00:00.000Z");
    // Verification: both lines hold the time and the result holds the task number.
    assert.equal(JSON.parse(lines[0]!).timestamp, "2026-11-14T00:00:00.000Z");
    assert.equal(JSON.parse(lines[1]!).timestamp, "2026-11-14T00:00:00.000Z");
    assert.ok(JSON.parse(lines[1]!).message.content[0].content.includes("#7"));
}

function assertBuildUpdateLineHoldsTheTaskIdAndStatus(): void {
    // Action: build an update line for task 7.
    const line = JSON.parse(buildUpdateLine(7, "in_progress", "2026-11-14T00:00:00.000Z"));
    // Verification: the tool use updates task "7" to in_progress at that time.
    assert.equal(line.timestamp, "2026-11-14T00:00:00.000Z");
    assert.equal(line.message.content[0].name, "TaskUpdate");
    assert.equal(line.message.content[0].input.taskId, "7");
    assert.equal(line.message.content[0].input.status, "in_progress");
}

function assertWriteLogWritesOneLinePerEntryWithALastLineBreak(): void {
    // Setup: a fixture.
    const fixture = createFixture();
    // Action: write a log with two lines.
    writeLog(fixture, "aaaaaaaa-1111", ["first", "second"]);
    // Verification: the file holds both lines and ends with a line break.
    assert.equal(readFileSync(join(fixture.transcriptFolder, "aaaaaaaa-1111.jsonl"), "utf8"), "first\nsecond\n");
}

function assertWriteLogWithNoLinesWritesOneLineBreak(): void {
    // Setup: a fixture.
    const fixture = createFixture();
    // Action: write a log with no lines.
    writeLog(fixture, "bbbbbbbb-2222", []);
    // Verification: the file holds only a line break.
    assert.equal(readFileSync(join(fixture.transcriptFolder, "bbbbbbbb-2222.jsonl"), "utf8"), "\n");
}

function assertBuildOldEntryFillsTheDefaults(): void {
    // Action: build the old entry of task 7 with no overrides.
    const entry = buildOldEntry(7, {});
    // Verification: the task number and the fixed last update are set.
    assert.equal(entry.taskNumber, 7);
    assert.equal(entry.lastUpdated, "2026-11-12T00:00:00Z");
    assert.deepEqual(entry.session, []);
}

function assertBuildOldEntryLetsOverridesWin(): void {
    // Action: build the old entry of task 7 with a branch and a blocker.
    const entry = buildOldEntry(7, { branch: "work", blockedBy: 5, lastUpdated: "2000-01-01T00:00:00Z" });
    // Verification: the overrides replace the defaults.
    assert.equal(entry.branch, "work");
    assert.equal(entry.blockedBy, 5);
    assert.equal(entry.lastUpdated, "2000-01-01T00:00:00Z");
}

function assertWriteOldRoadmapWritesTheEntriesAsJson(): void {
    // Setup: a fixture.
    const fixture = createFixture();
    const entries = [buildOldEntry(5, {}), buildOldEntry(7, { blockedBy: 5 })];
    // Action: write the old roadmap.
    writeOldRoadmap(fixture, entries);
    // Verification: the roadmap file holds the same entries.
    assert.deepEqual(JSON.parse(readFileSync(fixture.roadmapFile, "utf8")), entries);
}

function assertWriteOldRoadmapWritesAnEmptyList(): void {
    // Setup: a fixture.
    const fixture = createFixture();
    // Action: write an old roadmap with no entries.
    writeOldRoadmap(fixture, []);
    // Verification: the roadmap file holds an empty list.
    assert.deepEqual(JSON.parse(readFileSync(fixture.roadmapFile, "utf8")), []);
}

async function assertRunCollectReturnsTheOpenTaskFacts(): Promise<void> {
    // Setup: task 7 is open and task 8 is completed.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeTaskFile(fixture, 8, "completed");
    // Action: collect the facts.
    const facts = await runCollect(fixture);
    // Verification: only task 7 is listed as open.
    assert.equal(facts.openTasks.length, 1);
    assert.equal(facts.openTasks[0]!.taskNumber, 7);
}

async function assertRunCollectWritesTheFactsFile(): Promise<void> {
    // Setup: task 7 is open.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    // Action: collect the facts.
    await runCollect(fixture);
    // Verification: the facts file exists.
    assert.ok(existsSync(fixture.factsFile));
}

async function assertRunCollectReturnsNoOpenTasksForAnEmptyTaskFolder(): Promise<void> {
    // Setup: a fixture with no task files.
    const fixture = createFixture();
    // Action: collect the facts.
    const facts = await runCollect(fixture);
    // Verification: no task is open and none closed.
    assert.deepEqual(facts.openTasks, []);
    assert.deepEqual(facts.closedSinceLastRun, []);
}

async function assertRunCollectFullRunNeedsResearchForEveryTask(): Promise<void> {
    // Setup: task 7 has a current old entry.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeOldRoadmap(fixture, [buildOldEntry(7, {})]);
    // Action: collect the facts with fullRun true.
    const facts = await runCollect(fixture, true);
    // Verification: research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

test("test_create_fixture_makes_the_task_and_transcript_folders", assertCreateFixtureMakesTheTaskAndTranscriptFolders);
test("test_create_fixture_leaves_the_roadmap_and_facts_files_unwritten", assertCreateFixtureLeavesTheRoadmapAndFactsFilesUnwritten);
test("test_create_fixture_gives_each_call_its_own_folders", assertCreateFixtureGivesEachCallItsOwnFolders);
test("test_write_task_file_writes_the_task_under_its_number", assertWriteTaskFileWritesTheTaskUnderItsNumber);
test("test_write_task_file_handles_task_number_zero", assertWriteTaskFileHandlesTaskNumberZero);
test("test_build_create_lines_returns_the_tool_use_then_the_tool_result", assertBuildCreateLinesReturnsTheToolUseThenTheToolResult);
test("test_build_create_lines_pairs_the_result_with_the_tool_use_id", assertBuildCreateLinesPairsTheResultWithTheToolUseId);
test("test_build_create_lines_puts_the_time_and_task_number_in_the_lines", assertBuildCreateLinesPutsTheTimeAndTaskNumberInTheLines);
test("test_build_update_line_holds_the_task_id_and_status", assertBuildUpdateLineHoldsTheTaskIdAndStatus);
test("test_write_log_writes_one_line_per_entry_with_a_last_line_break", assertWriteLogWritesOneLinePerEntryWithALastLineBreak);
test("test_write_log_with_no_lines_writes_one_line_break", assertWriteLogWithNoLinesWritesOneLineBreak);
test("test_build_old_entry_fills_the_defaults", assertBuildOldEntryFillsTheDefaults);
test("test_build_old_entry_lets_overrides_win", assertBuildOldEntryLetsOverridesWin);
test("test_write_old_roadmap_writes_the_entries_as_json", assertWriteOldRoadmapWritesTheEntriesAsJson);
test("test_write_old_roadmap_writes_an_empty_list", assertWriteOldRoadmapWritesAnEmptyList);
test("test_run_collect_returns_the_open_task_facts", assertRunCollectReturnsTheOpenTaskFacts);
test("test_run_collect_writes_the_facts_file", assertRunCollectWritesTheFactsFile);
test("test_run_collect_returns_no_open_tasks_for_an_empty_task_folder", assertRunCollectReturnsNoOpenTasksForAnEmptyTaskFolder);
test("test_run_collect_full_run_needs_research_for_every_task", assertRunCollectFullRunNeedsResearchForEveryTask);
