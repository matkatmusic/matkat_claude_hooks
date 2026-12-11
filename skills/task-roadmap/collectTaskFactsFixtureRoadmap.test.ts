import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { buildOldEntry, createFixture, executeCollect, writeOldRoadmap, writeTaskFile } from "./collectTaskFactsFixture.ts";

// function assertBuildOldEntryFillsTheDefaults(): void {
//     // Action: build the old entry of task 7 with no overrides.
//     const entry = buildOldEntry(7, {});
//     // Verification: the task number and the fixed last update are set.
//     assert.equal(entry.taskNumber, 7);
//     assert.equal(entry.lastUpdated, "2026-11-12T00:00:00Z");
//     assert.deepEqual(entry.session, []);
// }

// function assertBuildOldEntryLetsOverridesWin(): void {
//     // Action: build the old entry of task 7 with a branch and a blocker.
//     const entry = buildOldEntry(7, { branch: "work", blockedBy: 5, lastUpdated: "2000-01-01T00:00:00Z" });
//     // Verification: the overrides replace the defaults.
//     assert.equal(entry.branch, "work");
//     assert.equal(entry.blockedBy, 5);
//     assert.equal(entry.lastUpdated, "2000-01-01T00:00:00Z");
// }

// function assertWriteOldRoadmapWritesTheEntriesAsJson(): void {
//     // Setup: a fixture.
//     const fixture = createFixture();
//     const entries = [buildOldEntry(5, {}), buildOldEntry(7, { blockedBy: 5 })];
//     // Action: write the old roadmap.
//     writeOldRoadmap(fixture, entries);
//     // Verification: the roadmap file holds the same entries.
//     assert.deepEqual(JSON.parse(readFileSync(fixture.roadmapFile, "utf8")), entries);
// }

// function assertWriteOldRoadmapWritesAnEmptyList(): void {
//     // Setup: a fixture.
//     const fixture = createFixture();
//     // Action: write an old roadmap with no entries.
//     writeOldRoadmap(fixture, []);
//     // Verification: the roadmap file holds an empty list.
//     assert.deepEqual(JSON.parse(readFileSync(fixture.roadmapFile, "utf8")), []);
// }

async function assertRunCollectReturnsTheOpenTaskFacts(): Promise<void> {
    // Setup: task 7 is open and task 8 is completed.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeTaskFile(fixture, 8, "completed");
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: only task 7 is listed as open.
    assert.equal(facts.openTasks.length, 1);
    assert.equal(facts.openTasks[0]!.taskNumber, 7);
}

async function assertRunCollectWritesTheFactsFile(): Promise<void> {
    // Setup: task 7 is open.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    // Action: collect the facts.
    await executeCollect(fixture);
    // Verification: the facts file exists.
    assert.ok(existsSync(fixture.factsFile));
}

async function assertRunCollectReturnsNoOpenTasksForAnEmptyTaskFolder(): Promise<void> {
    // Setup: a fixture with no task files.
    const fixture = createFixture();
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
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
    const facts = await executeCollect(fixture, true);
    // Verification: research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

// test("test_build_old_entry_fills_the_defaults", assertBuildOldEntryFillsTheDefaults);
// test("test_build_old_entry_lets_overrides_win", assertBuildOldEntryLetsOverridesWin);
// test("test_write_old_roadmap_writes_the_entries_as_json", assertWriteOldRoadmapWritesTheEntriesAsJson);
// test("test_write_old_roadmap_writes_an_empty_list", assertWriteOldRoadmapWritesAnEmptyList);
test("test_run_collect_returns_the_open_task_facts", assertRunCollectReturnsTheOpenTaskFacts);
test("test_run_collect_writes_the_facts_file", assertRunCollectWritesTheFactsFile);
test("test_run_collect_returns_no_open_tasks_for_an_empty_task_folder", assertRunCollectReturnsNoOpenTasksForAnEmptyTaskFolder);
test("test_run_collect_full_run_needs_research_for_every_task", assertRunCollectFullRunNeedsResearchForEveryTask);
