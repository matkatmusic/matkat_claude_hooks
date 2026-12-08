import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addReplacementChat, removeChat, undoReplacementChat } from "./teamChats.ts";
import { buildLeaderTeam, buildSampleTeam, buildTeamInMiddleOfSwap } from "./teamTestHelpers.ts";

function test_addReplacementChat_sets_old_chat_to_leaving() {
    // Scenario: the active planner is replaced.  Step: add the replacement. Check that the old chat is leaving.
    const team = buildSampleTeam();
    const { oldChat } = addReplacementChat(team, "planner");
    assert.equal(oldChat.status, "leaving");
    assert.equal(team.chats[0].status, "leaving");
}
test("test_addReplacementChat_sets_old_chat_to_leaving", test_addReplacementChat_sets_old_chat_to_leaving);

function test_addReplacementChat_adds_chat_with_number_raised_by_one() {
    // Scenario: the active planner is chat 1.  Step: add the replacement. Check number, name, pane and status of the new chat.
    const team = buildSampleTeam();
    const { newChat } = addReplacementChat(team, "planner");
    assert.equal(newChat.chatNumber, 2);
    assert.equal(newChat.chatName, "feature X planner 2");
    assert.equal(newChat.pane, "");
    assert.equal(newChat.status, "starting");
    assert.equal(team.chats[1], newChat);
}
test("test_addReplacementChat_adds_chat_with_number_raised_by_one", test_addReplacementChat_adds_chat_with_number_raised_by_one);

function test_addReplacementChat_keeps_job_and_model() {
    // Scenario: the new chat does the same work as the old chat.  Step: add the replacement. Check its job and model.
    const team = buildSampleTeam();
    const { newChat } = addReplacementChat(team, "planner");
    assert.equal(newChat.job, "planner");
    assert.equal(newChat.model, "sonnet");
}
test("test_addReplacementChat_keeps_job_and_model", test_addReplacementChat_keeps_job_and_model);

function test_addReplacementChat_throws_without_active_chat() {
    // Scenario: the job has no active chat.  Step: add a replacement for the job readers. Check that it throws.
    const team = buildSampleTeam();
    function addReplacementChatForReaders() {
        addReplacementChat(team, "readers");
    }
    assert.throws(addReplacementChatForReaders, /job readers has no active chat/);
}
test("test_addReplacementChat_throws_without_active_chat", test_addReplacementChat_throws_without_active_chat);

function test_addReplacementChat_keeps_the_team_leader_mark() {
    // Scenario: a team leader chat is replaced.  Step: replace the Director. Check that the new chat is marked.
    const { newChat } = addReplacementChat(buildLeaderTeam(), "Director");
    assert.equal(newChat.isTeamLeader, true);
}
test("test_addReplacementChat_keeps_the_team_leader_mark", test_addReplacementChat_keeps_the_team_leader_mark);

function assert_undoReplacementChat_sets_old_chat_active_again() {
    // Scenario: a swap failed.  Step: undo the replacement. Check that the old chat is active.
    const team = buildTeamInMiddleOfSwap();
    undoReplacementChat(team, "planner", "feature X planner 1");
    assert.equal(team.chats[0].status, "active");
}
test("test_undoReplacementChat_sets_old_chat_active_again", assert_undoReplacementChat_sets_old_chat_active_again);

function assert_undoReplacementChat_removes_and_returns_starting_chat() {
    // Scenario: a swap failed.  Step: undo the replacement. Check the returned chat and the chat list.
    const team = buildTeamInMiddleOfSwap();
    const removedChat = undoReplacementChat(team, "planner", "feature X planner 1");
    assert.equal(removedChat?.chatName, "feature X planner 2");
    assert.equal(team.chats.length, 1);
}
test("test_undoReplacementChat_removes_and_returns_starting_chat", assert_undoReplacementChat_removes_and_returns_starting_chat);

function assert_undoReplacementChat_returns_undefined_without_starting_chat() {
    // Scenario: the job has no starting chat.  Step: undo the replacement. Check for undefined.
    const team = buildSampleTeam();
    assert.equal(undoReplacementChat(team, "planner", "feature X planner 1"), undefined);
}
test("test_undoReplacementChat_returns_undefined_without_starting_chat", assert_undoReplacementChat_returns_undefined_without_starting_chat);

function assert_undoReplacementChat_keeps_old_chat_status_without_starting_chat() {
    // Scenario: no starting chat and the old chat is leaving.  Step: undo the replacement. Check the old chat stays leaving.
    const team = buildTeamInMiddleOfSwap();
    team.chats.splice(1, 1);
    undoReplacementChat(team, "planner", "feature X planner 1");
    assert.equal(team.chats[0].status, "leaving");
}
test("test_undoReplacementChat_keeps_old_chat_status_without_starting_chat", assert_undoReplacementChat_keeps_old_chat_status_without_starting_chat);

function assert_undoReplacementChat_keeps_active_new_chat() {
    // Scenario: the new chat is already active.  Step: undo the replacement. Check the new chat stays and the old chat stays leaving.
    const team = buildTeamInMiddleOfSwap();
    team.chats[1].status = "active" as never;
    assert.equal(undoReplacementChat(team, "planner", "feature X planner 1"), undefined);
    assert.equal(team.chats.length, 2);
    assert.equal(team.chats[0].status, "leaving");
}
test("test_undoReplacementChat_keeps_active_new_chat", assert_undoReplacementChat_keeps_active_new_chat);

// weak test (4): same as test_removeChat_keeps_the_other_chats

function test_removeChat_keeps_the_other_chats() {
    // Scenario: a chat closed.  Step: remove the old planner chat. Check that the new planner chat stays.
    const team = buildTeamInMiddleOfSwap();
    removeChat(team, "feature X planner 1");
    const chatNamesLeft: string[] = [];
    for (const chat of team.chats)
        chatNamesLeft.push(chat.chatName);
    assert.deepEqual(chatNamesLeft, ["feature X planner 2"]);
}
test("test_removeChat_keeps_the_other_chats", test_removeChat_keeps_the_other_chats);
