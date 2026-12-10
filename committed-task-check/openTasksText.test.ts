import { test } from "node:test";
import assert from "node:assert/strict";
import { assertBlocksWithCommit, createCommitInChat, executeHook, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

function assertInProgressTaskAlsoCountsAsOpen() {
    // Scenario: the only open task is in progress, not pending.
    const fixture = setUpFixture("in_progress");
    writeTranscript(fixture);
    const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop is blocked.
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

function assertNoOpenTasksPasses() {
    // Scenario: a commit exists but the only task is completed.
    const fixture = setUpFixture("completed");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    // The stop prints nothing.
    assert.equal(executeHook(fixture), "");
}

test("test_in_progress_task_also_counts_as_open", assertInProgressTaskAlsoCountsAsOpen);

test("test_no_open_tasks_passes", assertNoOpenTasksPasses);

/* obsolete: every chat now gets the same message, with no open task list and no named-task filter
test("test_team_leader_reason_lists_only_tasks_named_in_commit_messages", () => {
    // Scenario: two tasks are open, and a commit message names only one of them.
    const fixture = setUpFixture("pending");
    writeTask(fixture.home, OTHER_OPEN_TASK_NUMBER, "pending");
    writeTranscript(fixture);
    const commitHash = makeCommit(fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [OPEN_TASK_NUMBER] }));
    // The TeamLeader stop is blocked.
    const decision = JSON.parse(executeHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB));
    assert.equal(decision.decision, "block");
    // The reason holds the commit and the named task, and not the other task.
    assert.ok(decision.reason.includes(commitHash));
    assert.ok(decision.reason.includes(`subject ${OPEN_TASK_NUMBER}`));
    assert.ok(!decision.reason.includes(`subject ${OTHER_OPEN_TASK_NUMBER}`));
});

test("test_director_reason_lists_only_tasks_named_in_commit_messages", () => {
    // Scenario: two tasks are open, and a commit message names only one of them.
    const fixture = setUpFixture("pending");
    writeTask(fixture.home, OTHER_OPEN_TASK_NUMBER, "pending");
    writeTranscript(fixture);
    const commitHash = makeCommit(fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [OPEN_TASK_NUMBER] }));
    // The Director stop is blocked.
    const decision = JSON.parse(executeHook(fixture, {}, TASK_LIST_ID, DIRECTOR_JOB));
    assert.equal(decision.decision, "block");
    // The reason holds the commit and the named task, and not the other task.
    assert.ok(decision.reason.includes(commitHash));
    assert.ok(decision.reason.includes(`subject ${OPEN_TASK_NUMBER}`));
    assert.ok(!decision.reason.includes(`subject ${OTHER_OPEN_TASK_NUMBER}`));
});

test("test_team_leader_reason_holds_no_changed_file_names", () => {
    // Scenario: a commit changes second.txt, and its message names the open task.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [OPEN_TASK_NUMBER] }));
    // The TeamLeader stop is blocked.
    const decision = JSON.parse(executeHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB));
    assert.equal(decision.decision, "block");
    // The reason does not name the changed file.
    assert.ok(!decision.reason.includes("second.txt"));
});



test("test_team_leader_passes_when_no_commit_names_a_task", () => {
    // Scenario: a commit exists and a task is open, but the commit message names no task.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt", "work");
    // The TeamLeader stop prints nothing.
    assert.equal(executeHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB), "");
});

*/

/* obsolete: every chat now gets the same message, with the commit subject as git shows it
test("test_hash_text_no_longer_names_a_task_for_team_leader", () => {
    // Scenario: a commit message holds #N text for the open task, and no JSON.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt", `work for #${OPEN_TASK_NUMBER}`);
    // The TeamLeader stop prints nothing.
    assert.equal(executeHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB), "");
});

test("test_reason_shows_json_subject_value_for_team_leader", () => {
    // Scenario: a commit message is JSON that names the open task.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = makeCommit(fixture.repo, "second.txt", JSON.stringify({ subject: "fix swap retry", tasks: [OPEN_TASK_NUMBER] }));
    // The TeamLeader stop is blocked.
    const decision = JSON.parse(executeHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB));
    assert.equal(decision.decision, "block");
    // The commit line holds the hash and the subject value.
    assert.ok(decision.reason.includes(`commit ${commitHash} fix swap retry`));
    // The reason does not hold the raw JSON.
    assert.ok(!decision.reason.includes("\"tasks\""));
});

test("test_reason_shows_normal_subject_of_non_json_commit_for_team_leader", () => {
    // Scenario: a plain user commit comes first, then a JSON commit that names the open task.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const userHash = makeCommit(fixture.repo, "first-user.txt", "user work");
    const jsonHash = makeCommit(fixture.repo, "second.txt", JSON.stringify({ subject: "json work", tasks: [OPEN_TASK_NUMBER] }));
    // The TeamLeader stop is blocked.
    const decision = JSON.parse(executeHook(fixture, {}, TASK_LIST_ID, TEAM_LEADER_JOB));
    assert.equal(decision.decision, "block");
    // The reason holds the plain subject line of the user commit.
    assert.ok(decision.reason.includes(`commit ${userHash} user work`));
    // The reason holds the JSON commit.
    assert.ok(decision.reason.includes(jsonHash));
});

test("test_bad_json_commit_message_fails_the_hook_for_team_leader", () => {
    // Scenario: a commit message starts with { but is not valid JSON.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt", "{not json");
    // The hook exits with a non-zero status.
    assert.notEqual(runHookAndGetExitStatus(fixture, TEAM_LEADER_JOB), 0);
});

test("test_director_gets_tasks_from_json_commit_message", () => {
    // Scenario: two tasks are open, and a JSON commit message names only the second one.
    const fixture = setUpFixture("pending");
    writeTask(fixture.home, OTHER_OPEN_TASK_NUMBER, "pending");
    writeTranscript(fixture);
    makeCommit(fixture.repo, "second.txt", JSON.stringify({ subject: "work", tasks: [OTHER_OPEN_TASK_NUMBER] }));
    // The Director stop is blocked.
    const decision = JSON.parse(executeHook(fixture, {}, TASK_LIST_ID, DIRECTOR_JOB));
    assert.equal(decision.decision, "block");
    // The reason holds the named task, and not the other task.
    assert.ok(decision.reason.includes(`subject ${OTHER_OPEN_TASK_NUMBER}`));
    assert.ok(!decision.reason.includes(`subject ${OPEN_TASK_NUMBER}`));
});
*/
