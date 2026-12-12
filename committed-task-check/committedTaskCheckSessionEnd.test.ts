import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createCommitInChat, executeHook, getHelperJob, getTaskListId, setUpFixture, waitPastNextSecond, writeTranscript } from "./committedTaskCheckFixture.ts";
import { executeHookForTwoChats, getCommitListPath, readCommitList } from "./committedTaskCheckListFileTestHelpers.ts";

test("test_session_end_without_list_file_is_quiet", () => {
    const fixture = setUpFixture("pending");
    // The hook exits with status 0 and prints nothing.
    assert.equal(executeHook(fixture, { hook_event_name: "SessionEnd" }), "");
});

test("test_session_end_removes_the_list_file_and_keeps_the_state_file", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    executeHook(fixture);
    const stateFilePath = `${fixture.stateDir}/${fixture.sessionId}.json`;
    const stateTextBefore = readFileSync(stateFilePath, "utf8");
    assert.ok(existsSync(getCommitListPath(fixture)));
    executeHook(fixture, { hook_event_name: "SessionEnd" });
    assert.equal(existsSync(getCommitListPath(fixture)), false);
    assert.equal(readFileSync(stateFilePath, "utf8"), stateTextBefore);
});

test("test_session_end_of_a_skipped_helper_chat_removes_the_list_file", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    executeHook(fixture);
    assert.ok(existsSync(getCommitListPath(fixture)));
    executeHook(fixture, { hook_event_name: "SessionEnd" }, getTaskListId(), getHelperJob());
    assert.equal(existsSync(getCommitListPath(fixture)), false);
});

test("test_two_chats_have_own_list_files", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const { firstHash, secondHash } = executeHookForTwoChats(fixture);
    // Each file holds only the commit of its chat.
    assert.ok(readCommitList(fixture).includes(firstHash));
    assert.ok(!readCommitList(fixture).includes(secondHash));
    assert.ok(readCommitList(fixture, "session-two").includes(secondHash));
});

test("test_exit_of_one_chat_keeps_the_list_file_of_the_other_chat", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    executeHookForTwoChats(fixture);
    // The exit of the first chat removes only its own file.
    executeHook(fixture, { hook_event_name: "SessionEnd" });
    assert.equal(existsSync(getCommitListPath(fixture)), false);
    assert.ok(existsSync(getCommitListPath(fixture, "session-two")));
});

test("test_resumed_chat_writes_the_list_file_again", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    createCommitInChat(fixture, fixture.repo, "second.txt");
    executeHook(fixture);
    executeHook(fixture, { hook_event_name: "SessionEnd" });
    waitPastNextSecond();
    const newHash = createCommitInChat(fixture, fixture.repo, "third.txt");
    executeHook(fixture);
    // The file is back and holds the new commit.
    assert.ok(readCommitList(fixture).includes(newHash));
});
