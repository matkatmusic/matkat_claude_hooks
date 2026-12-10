import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { assertBlocksWithCommit, createCommit, createCommitInChat, executeGit, executeHook, getDirectorJob, getHelperJob, getOpenTaskNumber, getTaskListId, getTeamLeaderJob, readReason, setUpFixture, waitPastNextSecond, writeTranscript } from "./committedTaskCheckFixture.ts";

function assertReasonHoldsScriptPathAndRoadmapPathWhenRoadmapExists(): void {
    // Scenario: a commit and an open task exist, and the repo has a roadmap file for the task list.
    const fixture = setUpFixture("pending");
    const topLevelFolder = executeGit(fixture.repo, ["rev-parse", "--show-toplevel"]);
    const roadmapFile = `${topLevelFolder}/plans/${getTaskListId()}-roadmap.json`;
    mkdirSync(`${topLevelFolder}/plans`);
    writeFileSync(roadmapFile, "[]\n");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop blocks.
    const decision = JSON.parse(executeHook(fixture));
    assert.equal(decision.decision, "block");
    // The reason holds the real script path and the real roadmap path.
    assert.ok(decision.reason.includes(`${import.meta.dirname}/markRoadmapTaskCompleted.ts`));
    assert.ok(decision.reason.includes(roadmapFile));
}

test("test_reason_holds_script_path_and_roadmap_path_when_roadmap_exists", assertReasonHoldsScriptPathAndRoadmapPathWhenRoadmapExists);

function assertReasonHoldsNoScriptPathWhenRoadmapIsMissing(): void {
    // Scenario: a commit and an open task exist, and the repo has no roadmap file.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop blocks.
    const decision = JSON.parse(executeHook(fixture));
    assert.equal(decision.decision, "block");
    // The reason holds no roadmap script path.
    assert.ok(!decision.reason.includes("markRoadmapTaskCompleted"));
}

test("test_reason_holds_no_script_path_when_roadmap_is_missing", assertReasonHoldsNoScriptPathWhenRoadmapIsMissing);

function assertDroppedCommitsStillSaveTheCheckTime(): void {
    // Scenario: only another chat's commit exists.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommit(fixture.repo, "second.txt");
    executeHook(fixture);
    // The check time is saved.
    const state = JSON.parse(readFileSync(`${fixture.stateDir}/${fixture.sessionId}.json`, "utf8"));
    assert.equal(typeof state.lastCommitCheckSeconds, "number");
}

test("test_dropped_commits_still_save_the_check_time", assertDroppedCommitsStillSaveTheCheckTime);

function assertSecondFiringListsOnlyTheNewerCommit(): void {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const firstHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    assertBlocksWithCommit(executeHook(fixture), firstHash);
    waitPastNextSecond();
    const secondHash = createCommitInChat(fixture, fixture.repo, "third.txt");
    const reason = readReason(executeHook(fixture));
    assert.ok(reason.includes(secondHash));
    assert.ok(!reason.includes(firstHash));
}

test("test_second_firing_lists_only_the_newer_commit", assertSecondFiringListsOnlyTheNewerCommit);

function assertNormalChatAndTeamLeaderGetTheSameMessageWithoutATaskList(): void {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [getOpenTaskNumber()] }));
    const normalReason = readReason(executeHook(fixture));
    rmSync(fixture.stateDir, { recursive: true });
    const teamLeaderReason = readReason(executeHook(fixture, {}, getTaskListId(), getTeamLeaderJob()));
    assert.equal(teamLeaderReason, normalReason);
    rmSync(fixture.stateDir, { recursive: true });
    assert.equal(readReason(executeHook(fixture, {}, getTaskListId(), getDirectorJob())), normalReason);
    assert.ok(!normalReason.includes(`subject ${getOpenTaskNumber()}`));
    assert.ok(normalReason.includes("second.txt"));
}

test("test_normal_chat_and_team_leader_get_the_same_message_without_a_task_list", assertNormalChatAndTeamLeaderGetTheSameMessageWithoutATaskList);

function assertHelperChatOfTeamGetsNoCommitCheck(): void {
    // Scenario: a helper chat of a team makes a commit that names the open task.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [getOpenTaskNumber()] }));
    // The helper stop prints nothing.
    assert.equal(executeHook(fixture, {}, getTaskListId(), getHelperJob()), "");
}

test("test_helper_chat_of_team_gets_no_commit_check", assertHelperChatOfTeamGetsNoCommitCheck);
