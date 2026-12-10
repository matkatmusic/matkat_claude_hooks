// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { buildOldEntry, buildUpdateLine, createFixture, executeCollect, writeLog, writeOldRoadmap, writeTaskFile } from "./collectTaskFactsFixture.ts";

function executeGit(repoFolder: string, gitArguments: string[]): void {
    const result = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...gitArguments], { cwd: repoFolder, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
}

function createRepoWithCommit(parentFolder: string, branch: string, message: string): string {
    const repoFolder = join(parentFolder, "repo");
    mkdirSync(repoFolder);
    executeGit(repoFolder, ["-c", `init.defaultBranch=${branch}`, "init", "-q"]);
    executeGit(repoFolder, ["commit", "-q", "--allow-empty", "-m", message]);
    return repoFolder;
}

async function assertNeedsResearchIsTrueForEveryTaskOnAFullRun(): Promise<void> {
    // Setup: task 7 has a current old entry.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeOldRoadmap(fixture, [buildOldEntry(7, {})]);
    // Action: collect the facts with fullRun true.
    const facts = await executeCollect(fixture, true);
    // Verification: research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

async function assertNeedsResearchIsTrueForATaskWithNoOldEntry(): Promise<void> {
    // Setup: task 7 is open and the roadmap file does not exist.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: research is needed and oldEntry is null.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
    assert.equal(facts.openTasks[0]!.oldEntry, null);
}

async function assertNeedsResearchIsTrueWhenTheLastEventIsNewerThanTheOldLastUpdated(): Promise<void> {
    // Setup: an update on 2026-11-14 and an old entry last updated on 2026-11-12.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "in_progress");
    writeLog(fixture, "aaaaaaaa-1111", [buildUpdateLine(7, "in_progress", "2026-11-14T00:00:00.000Z")]);
    writeOldRoadmap(fixture, [buildOldEntry(7, {})]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

async function assertNeedsResearchIsTrueWhenTheOldIntegerBlockedByIsNoLongerAnOpenTask(): Promise<void> {
    // Setup: task 7 was blocked by task 5, and task 5 is now completed.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeTaskFile(fixture, 5, "completed");
    writeOldRoadmap(fixture, [buildOldEntry(7, { blockedBy: 5 })]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: research is needed for task 7.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

async function assertNeedsResearchIsFalseWhenNoCauseApplies(): Promise<void> {
    // Setup: old entry is current, no newer event, blocker still open, no repo.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeTaskFile(fixture, 5, "pending");
    writeLog(fixture, "aaaaaaaa-1111", [buildUpdateLine(7, "pending", "2026-11-11T00:00:00.000Z")]);
    writeOldRoadmap(fixture, [buildOldEntry(5, {}), buildOldEntry(7, { blockedBy: 5 })]);
    // Action: collect the facts.
    const facts = await executeCollect(fixture);
    // Verification: neither task needs research and the old entry is carried along.
    assert.equal(facts.openTasks[1]!.needsResearch, false);
    assert.equal(facts.openTasks[1]!.oldEntry!.blockedBy, 5);
}

async function assertNeedsResearchIsTrueWhenACommitMessageNamesTheTaskNumberAfterTheLastUpdate(): Promise<void> {
    // Setup: a repo whose newest commit says #7.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeOldRoadmap(fixture, [buildOldEntry(7, { lastUpdated: "2000-01-01T00:00:00Z" })]);
    const repoFolder = createRepoWithCommit(join(fixture.taskFolder, ".."), "main", "work for #7 done");
    // Action: collect the facts with that repo.
    const facts = await executeCollect(fixture, false, [repoFolder]);
    // Verification: research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

async function assertACommitThatNamesTaskSeventyDoesNotCountForTaskSeven(): Promise<void> {
    // Setup: a repo whose newest commit says #70.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeOldRoadmap(fixture, [buildOldEntry(7, { lastUpdated: "2000-01-01T00:00:00Z" })]);
    const repoFolder = createRepoWithCommit(join(fixture.taskFolder, ".."), "main", "work for #70 done");
    // Action: collect the facts with that repo.
    const facts = await executeCollect(fixture, false, [repoFolder]);
    // Verification: no research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, false);
}

async function assertNeedsResearchIsTrueWhenTheOldBranchHasACommitNewerThanLastUpdated(): Promise<void> {
    // Setup: an old entry on branch work, and a repo whose branch work has a fresh commit.
    const fixture = createFixture();
    writeTaskFile(fixture, 7, "pending");
    writeOldRoadmap(fixture, [buildOldEntry(7, { branch: "work", lastUpdated: "2000-01-01T00:00:00Z" })]);
    const repoFolder = createRepoWithCommit(join(fixture.taskFolder, ".."), "work", "plain message");
    // Action: collect the facts with that repo.
    const facts = await executeCollect(fixture, false, [repoFolder]);
    // Verification: research is needed.
    assert.equal(facts.openTasks[0]!.needsResearch, true);
}

test("needsResearch is true for every task on a full run", assertNeedsResearchIsTrueForEveryTaskOnAFullRun);
test("needsResearch is true for a task with no old entry", assertNeedsResearchIsTrueForATaskWithNoOldEntry);
test("needsResearch is true when the last event is newer than the old lastUpdated", assertNeedsResearchIsTrueWhenTheLastEventIsNewerThanTheOldLastUpdated);
test("needsResearch is true when the old integer blockedBy is no longer an open task", assertNeedsResearchIsTrueWhenTheOldIntegerBlockedByIsNoLongerAnOpenTask);
test("needsResearch is false when no cause applies", assertNeedsResearchIsFalseWhenNoCauseApplies);
test("needsResearch is true when a commit message names the task number after the last update", assertNeedsResearchIsTrueWhenACommitMessageNamesTheTaskNumberAfterTheLastUpdate);
test("a commit that names #70 does not count for task 7", assertACommitThatNamesTaskSeventyDoesNotCountForTaskSeven);
test("needsResearch is true when the old branch has a commit newer than lastUpdated", assertNeedsResearchIsTrueWhenTheOldBranchHasACommitNewerThanLastUpdated);
