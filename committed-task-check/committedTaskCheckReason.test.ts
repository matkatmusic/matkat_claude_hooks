import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { assertBlocksWithCommit, DIRECTOR_JOB, HELPER_JOB, makeCommit, makeCommitInChat, OPEN_TASK_NUMBER, readReason, runGit, runHook, setUpFixture, sleepPastNextSecond, TASK_LIST_ID, TEAM_LEADER_JOB, writeTranscript } from "./committedTaskCheckFixture.ts";

function assertReasonHoldsScriptPathAndRoadmapPathWhenRoadmapExists(): void {
    // Scenario: a commit and an open task exist, and the repo has a roadmap file for the task list.
    const fixture = setUpFixture("pending");
    const topLevelFolder = runGit(fixture.repo, ["rev-parse", "--show-toplevel"]);
    const roadmapFile = `${topLevelFolder}/plans/${TASK_LIST_ID}-roadmap.json`;
    mkdirSync(`${topLevelFolder}/plans`);
    writeFileSync(roadmapFile, "[]\n");
    writeTranscript(fixture);
    makeCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop blocks.
    const decision = JSON.parse(runHook(fixture));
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
    makeCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop blocks.
    const decision = JSON.parse(runHook(fixture));
    assert.equal(decision.decision, "block");
    // The reason holds no roadmap script path.
    assert.ok(!decision.reason.includes("markRoadmapTaskCompleted"));
}

test("test_reason_holds_no_script_path_when_roadmap_is_missing", assertReasonHoldsNoScriptPathWhenRoadmapIsMissing);

function assertDroppedCommitsStillSaveTheCheckTime(): void {
    // Scenario: only another chat's commit exists.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt");
    runHook(fixture);
    // The check time is saved.
    const state = JSON.parse(readFileSync(`${fixture.stateDir}/${fixture.sessionId}.json`, "utf8"));
    assert.equal(typeof state.lastCommitCheckSeconds, "number");
}

test("test_dropped_commits_still_save_the_check_time", assertDroppedCommitsStillSaveTheCheckTime);

function assertSecondFiringListsOnlyTheNewerCommit(): void {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const firstHash = makeCommitInChat(fixture, fixture.repo, "second.txt");
    assertBlocksWithCommit(runHook(fixture), firstHash);
    sleepPastNextSecond();
    const secondHash = makeCommitInChat(fixture, fixture.repo, "third.txt");
    const reason = readReason(runHook(fixture));
    assert.ok(reason.includes(secondHash));
    assert.ok(!reason.includes(firstHash));
}

test("test_second_firing_lists_only_the_newer_commit", assertSecondFiringListsOnlyTheNewerCommit);

function assertNormalChatAndTeamLeaderGetTheSameMessageWithoutATaskList(): void {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommitInChat(fixture, fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [OPEN_TASK_NUMBER] }));
    const normalReason = readReason(runHook(fixture));
    rmSync(fixture.stateDir, { recursive: true });
    const teamLeaderReason = readReason(runHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB));
    assert.equal(teamLeaderReason, normalReason);
    rmSync(fixture.stateDir, { recursive: true });
    assert.equal(readReason(runHook(fixture, {}, TASK_LIST_ID, DIRECTOR_JOB)), normalReason);
    assert.ok(!normalReason.includes(`subject ${OPEN_TASK_NUMBER}`));
    assert.ok(normalReason.includes("second.txt"));
}

test("test_normal_chat_and_team_leader_get_the_same_message_without_a_task_list", assertNormalChatAndTeamLeaderGetTheSameMessageWithoutATaskList);

function assertHelperChatOfTeamGetsNoCommitCheck(): void {
    // Scenario: a helper chat of a team makes a commit that names the open task.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommitInChat(fixture, fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [OPEN_TASK_NUMBER] }));
    // The helper stop prints nothing.
    assert.equal(runHook(fixture, {}, TASK_LIST_ID, HELPER_JOB), "");
}

test("test_helper_chat_of_team_gets_no_commit_check", assertHelperChatOfTeamGetsNoCommitCheck);
