import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildReplacedChat, buildReplacedTeam, listReplacedNoticeChatNames } from "./teamTestHelpers.ts";

function assertNoticeChatNamesAreSortedAlphabetically() {
    // Build a team where the TeamLeader is replaced and the notice order is Planner then PlanAuditor.
    const oldChat = buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true, status: "leaving" });
    const team = buildReplacedTeam("T", [
        buildReplacedChat("T", "Director", 1),
        oldChat,
        buildReplacedChat("T", "TeamLeader", 2, { isTeamLeader: true }),
        buildReplacedChat("T", "Planner", 1),
        buildReplacedChat("T", "PlanAuditor", 1),
    ]);
    // List the chat names of the replaced notice chats.
    const chatNames = listReplacedNoticeChatNames(team, oldChat, "T TeamLeader 2", undefined, [], []);
    // Check that the names come back sorted, so PlanAuditor is before Planner.
    assert.deepEqual(chatNames, ["T Director 1", "T PlanAuditor 1", "T Planner 1"]);
}
test("test_listReplacedNoticeChatNames_sorts_the_names", assertNoticeChatNamesAreSortedAlphabetically);

function assertNoticeChatNamesAreEmptyWithoutRecipients() {
    // Build a team where a Planner is replaced and no TeamLeader exists.
    const oldChat = buildReplacedChat("T", "Planner", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [oldChat, buildReplacedChat("T", "Planner", 2)]);
    // List the chat names of the replaced notice chats.
    const chatNames = listReplacedNoticeChatNames(team, oldChat, "T Planner 2", undefined, [], []);
    // Check that the list is empty.
    assert.deepEqual(chatNames, []);
}
test("test_listReplacedNoticeChatNames_is_empty_without_recipients", assertNoticeChatNamesAreEmptyWithoutRecipients);

function assertReadFindJobNameIsUsedForReadFindReplacement() {
    // Build a team where the chat of the job "Read-Find-orchestrator" is replaced.
    const oldChat = buildReplacedChat("T", "Read-Find-orchestrator", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        buildReplacedChat("T", "Director", 1),
        buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true }),
        oldChat,
    ]);
    // List the chat names of the replaced notice chats.
    const chatNames = listReplacedNoticeChatNames(team, oldChat, "T Read-Find-orchestrator 2", undefined, [], []);
    // Check that the Director and the TeamLeader are in the list.
    assert.deepEqual(chatNames, ["T Director 1", "T TeamLeader 1"]);
}
test("test_listReplacedNoticeChatNames_uses_read_find_job_name", assertReadFindJobNameIsUsedForReadFindReplacement);

function assertDirectorJobNameIsUsedForDirectorReplacement() {
    // Build a team where the chat of the job "Director" is replaced and the Read-Find chat exists.
    const oldChat = buildReplacedChat("T", "Director", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        oldChat,
        buildReplacedChat("T", "Read-Find-orchestrator", 1),
        buildReplacedChat("T", "Planner", 1),
    ]);
    // List the chat names of the replaced notice chats.
    const chatNames = listReplacedNoticeChatNames(team, oldChat, "T Director 2", undefined, [], []);
    // Check that only the Read-Find chat is in the list.
    assert.deepEqual(chatNames, ["T Read-Find-orchestrator 1"]);
}
test("test_listReplacedNoticeChatNames_uses_director_job_name", assertDirectorJobNameIsUsedForDirectorReplacement);
