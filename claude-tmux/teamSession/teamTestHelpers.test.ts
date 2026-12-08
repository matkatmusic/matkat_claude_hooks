import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLeaderTeam, buildReplacedChat, buildReplacedTeam, buildSampleTeam, buildTeamInMiddleOfSwap, listReplacedNoticeChatNames } from "./teamTestHelpers.ts";

function assertChatNameJoinsTeamJobAndNumber() {
    // Build a chat for team "T", job "Planner", number 2.
    const chat = buildReplacedChat("T", "Planner", 2);
    // Check that the chat name is the team name, the job and the number with spaces.
    assert.equal(chat.chatName, "T Planner 2");
}
test("test_buildReplacedChat_joins_team_job_and_number_into_chat_name", assertChatNameJoinsTeamJobAndNumber);

function assertChatKeepsJobAndNumber() {
    // Build a chat for job "Planner" and number 2.
    const chat = buildReplacedChat("T", "Planner", 2);
    // Check that the job and the number are in their own fields.
    assert.equal(chat.job, "Planner");
    assert.equal(chat.chatNumber, 2);
}
test("test_buildReplacedChat_keeps_job_and_number_fields", assertChatKeepsJobAndNumber);

function assertChatIsActiveAndHasWorkedByDefault() {
    // Build a chat with no extra fields.
    const chat = buildReplacedChat("T", "Planner", 1);
    // Check that the chat is active.
    assert.equal(chat.status, "active");
    // Check that the chat does not need its role text.
    assert.equal(chat.needsRoleText, false);
}
test("test_buildReplacedChat_is_active_and_has_worked_by_default", assertChatIsActiveAndHasWorkedByDefault);

function assertExtraFieldsReplaceDefaults() {
    // Build a chat with the status leaving and needsRoleText true.
    const chat = buildReplacedChat("T", "Planner", 1, { status: "leaving", needsRoleText: true });
    // Check that both extra fields replace the defaults.
    assert.equal(chat.status, "leaving");
    assert.equal(chat.needsRoleText, true);
}
test("test_buildReplacedChat_extra_fields_replace_defaults", assertExtraFieldsReplaceDefaults);

function assertExtraFieldsAddTeamLeaderFlag() {
    // Build a chat with the extra field isTeamLeader.
    const chat = buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true });
    // Check that the flag is on the chat.
    assert.equal(chat.isTeamLeader, true);
}
test("test_buildReplacedChat_extra_fields_add_team_leader_flag", assertExtraFieldsAddTeamLeaderFlag);

function assertChatHasNoTeamLeaderFlagByDefault() {
    // Build a chat with no extra fields.
    const chat = buildReplacedChat("T", "Planner", 1);
    // Check that the flag is not set.
    assert.equal(chat.isTeamLeader, undefined);
}
test("test_buildReplacedChat_has_no_team_leader_flag_by_default", assertChatHasNoTeamLeaderFlagByDefault);

function assertTeamHasGivenNameAndWorkDirectory() {
    // Build a team named "T" with no chats.
    const team = buildReplacedTeam("T", []);
    // Check the team name and the work folder.
    assert.equal(team.teamName, "T");
    assert.equal(team.workDirectory, "/w");
}
test("test_buildReplacedTeam_has_given_name_and_work_directory", assertTeamHasGivenNameAndWorkDirectory);

function assertTeamHoldsGivenChatsInOrder() {
    // Build two chats and put them in a team.
    const firstChat = buildReplacedChat("T", "Director", 1);
    const secondChat = buildReplacedChat("T", "Planner", 1);
    const team = buildReplacedTeam("T", [firstChat, secondChat]);
    // Check that the team holds both chats in the same order.
    assert.deepEqual(team.chats, [firstChat, secondChat]);
}
test("test_buildReplacedTeam_holds_given_chats_in_order", assertTeamHoldsGivenChatsInOrder);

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

function assertLeaderTeamIsNamedT() {
    // Build the leader team.
    const team = buildLeaderTeam();
    // Check the team name and the work folder.
    assert.equal(team.teamName, "T");
    assert.equal(team.workDirectory, "/w");
}
test("test_buildLeaderTeam_is_named_T_with_work_directory", assertLeaderTeamIsNamedT);

function assertLeaderTeamHasThreeChatsInOrder() {
    // Build the leader team.
    const team = buildLeaderTeam();
    // Make the list of chat names.
    const chatNames: string[] = [];
    for (const chat of team.chats)
        chatNames.push(chat.chatName);
    // Check that the three chats come in this order.
    assert.deepEqual(chatNames, ["T Director 1", "T Planner 1", "T Planner 2"]);
}
test("test_buildLeaderTeam_has_three_chats_in_order", assertLeaderTeamHasThreeChatsInOrder);

function assertOnlyTheDirectorLeadsTheLeaderTeam() {
    // Build the leader team.
    const team = buildLeaderTeam();
    // Make the list of chat names with the team leader flag.
    const leaderChatNames: string[] = [];
    for (const chat of team.chats) {
        if (chat.isTeamLeader === true)
            leaderChatNames.push(chat.chatName);
    }
    // Check that only the Director has the flag.
    assert.deepEqual(leaderChatNames, ["T Director 1"]);
}
test("test_buildLeaderTeam_has_only_the_director_as_team_leader", assertOnlyTheDirectorLeadsTheLeaderTeam);

function assertLeaderTeamFirstPlannerIsLeaving() {
    // Build the leader team.
    const team = buildLeaderTeam();
    // Check that Planner 1 is leaving and Planner 2 is active.
    assert.equal(team.chats[1].status, "leaving");
    assert.equal(team.chats[2].status, "active");
}
test("test_buildLeaderTeam_has_leaving_first_planner_and_active_second_planner", assertLeaderTeamFirstPlannerIsLeaving);

function assertSampleTeamHasOneActivePlanner() {
    // Build the sample team.
    const team = buildSampleTeam();
    // Check that it has one chat, an active planner.
    assert.equal(team.chats.length, 1);
    assert.equal(team.chats[0].status, "active");
}
test("test_buildSampleTeam_has_one_active_planner", assertSampleTeamHasOneActivePlanner);

function assertTeamInMiddleOfSwapHasLeavingAndStartingPlanner() {
    // Build the team in the middle of a swap.
    const team = buildTeamInMiddleOfSwap();
    // Check that planner 1 is leaving and planner 2 is starting.
    assert.equal(team.chats[0].status, "leaving");
    assert.equal(team.chats[1].status, "starting");
}
test("test_buildTeamInMiddleOfSwap_has_leaving_and_starting_planner", assertTeamInMiddleOfSwapHasLeavingAndStartingPlanner);

function assertSampleTeamIsNewObjectEachCall() {
    // Build the sample team twice and remove the chats of the first one.
    const firstTeam = buildSampleTeam();
    const secondTeam = buildSampleTeam();
    firstTeam.chats.pop();
    // Check that the second team still has its chat.
    assert.equal(secondTeam.chats.length, 1);
}
test("test_buildSampleTeam_gives_a_new_object_each_call", assertSampleTeamIsNewObjectEachCall);
