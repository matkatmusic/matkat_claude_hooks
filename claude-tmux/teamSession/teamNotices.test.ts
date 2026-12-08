import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Team } from "./teamFile.ts";
import { listNoticeChats } from "./teamNotices.ts";
import { buildReplacedChat, buildReplacedTeam, listReplacedNoticeChatNames } from "./teamTestHelpers.ts";

function buildNoticeTeam(): Team {
    return {
        teamName: "T",
        workDirectory: "/w",
        chats: [
            { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "sonnet", status: "leaving" as const },
            { job: "Director", chatNumber: 2, chatName: "T Director 2", pane: "%2", model: "sonnet", status: "active" as const },
            { job: "Planner", chatNumber: 1, chatName: "T Planner 1", pane: "%3", model: "sonnet", status: "active" as const, needsRoleText: false },
            { job: "PlanAuditor", chatNumber: 1, chatName: "T PlanAuditor 1", pane: "%4", model: "sonnet", status: "active" as const, needsRoleText: true },
        ],
    };
}

function listNoticeChatNames(): string[] {
    const chatNames: string[] = [];
    for (const chat of listNoticeChats(buildNoticeTeam(), "T Director 2"))
        chatNames.push(chat.chatName);
    return chatNames;
}

function assertActiveChatThatHasWorkedIsListed() {
    // Scenario: an active helper has run a turn. Step: list notice chats. Check "T Planner 1" is listed.
    assert.ok(listNoticeChatNames().includes("T Planner 1"));
}
test("test_listNoticeChats_includes_active_chat_that_has_worked", assertActiveChatThatHasWorkedIsListed);

function assertNewChatIsNotListed() {
    // Scenario: the new chat is active too. Step: list notice chats. Check it is not listed.
    assert.ok(!listNoticeChatNames().includes("T Director 2"));
}
test("test_listNoticeChats_leaves_out_the_new_chat", assertNewChatIsNotListed);

function assertIdleHelperChatIsNotListed() {
    // Scenario: an active helper never ran a turn. Step: list notice chats. Check "T PlanAuditor 1" is not listed.
    assert.ok(!listNoticeChatNames().includes("T PlanAuditor 1"));
}
test("test_listNoticeChats_leaves_out_idle_helper_chat", assertIdleHelperChatIsNotListed);

function assertLeavingChatIsNotListed() {
    // Scenario: the old chat has the status leaving. Step: list notice chats. Check "T Director 1" is not listed.
    assert.ok(!listNoticeChatNames().includes("T Director 1"));
}
test("test_listNoticeChats_leaves_out_leaving_chat", assertLeavingChatIsNotListed);

function assertHelperReplacedNotifiesOnlyTeamLeader() {
    // Scenario: a Planner is replaced. The team has a TeamLeader and helpers. Step: list. Check only the TeamLeader.
    const oldChat = buildReplacedChat("T", "Planner", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        buildReplacedChat("T", "Director", 1),
        buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true }),
        oldChat,
        buildReplacedChat("T", "Planner", 2),
        buildReplacedChat("T", "PlanAuditor", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T Planner 2", undefined, [], []), ["T TeamLeader 1"]);
}
test("test_listReplacedNoticeChats_helper_replaced_notifies_only_team_leader", assertHelperReplacedNotifiesOnlyTeamLeader);

function assertHelperReplacedWithoutTeamLeaderGivesEmptyList() {
    // Scenario: a Planner is replaced in a team with no TeamLeader. Step: list. Check the list is empty.
    const oldChat = buildReplacedChat("T", "Planner", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        buildReplacedChat("T", "Director", 1),
        oldChat,
        buildReplacedChat("T", "Planner", 2),
        buildReplacedChat("T", "PlanAuditor", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T Planner 2", undefined, [], []), []);
}
test("test_listReplacedNoticeChats_helper_replaced_without_team_leader_gives_empty_list", assertHelperReplacedWithoutTeamLeaderGivesEmptyList);

function assertReadFindReplacedNotifiesTeamLeaderAndDirector() {
    // Scenario: the Read-Find-orchestrator of the Director's team is replaced. Step: list. Check TeamLeader and Director are listed.
    const oldChat = buildReplacedChat("T", "Read-Find-orchestrator", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        buildReplacedChat("T", "Director", 1),
        buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true }),
        oldChat,
        buildReplacedChat("T", "Read-Find-orchestrator", 2),
        buildReplacedChat("T", "Planner", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T Read-Find-orchestrator 2", undefined, [], []), ["T Director 1", "T TeamLeader 1"]);
}
test("test_listReplacedNoticeChats_read_find_replaced_notifies_team_leader_and_same_team_director", assertReadFindReplacedNotifiesTeamLeaderAndDirector);

function assertTeamLeaderReplacedInFirstTeamNotifiesHelpersAndDirector() {
    // Scenario: the first job team TeamLeader is replaced. No parent team. Step: list. Check Director and helpers.
    const oldChat = buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true, status: "leaving" });
    const team = buildReplacedTeam("T", [
        buildReplacedChat("T", "Director", 1),
        oldChat,
        buildReplacedChat("T", "TeamLeader", 2, { isTeamLeader: true }),
        buildReplacedChat("T", "Planner", 1),
        buildReplacedChat("T", "PlanAuditor", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T TeamLeader 2", undefined, [], []), ["T Director 1", "T PlanAuditor 1", "T Planner 1"]);
}
test("test_listReplacedNoticeChats_team_leader_replaced_in_first_team_notifies_helpers_and_director", assertTeamLeaderReplacedInFirstTeamNotifiesHelpersAndDirector);

function assertTeamLeaderReplacedInChildTeamNotifiesHelpersAndParentDirector() {
    // Scenario: a child team TeamLeader is replaced. Step: list. Check child helpers and parent Director, not parent Read-Find.
    const oldChat = buildReplacedChat("C", "TeamLeader", 1, { isTeamLeader: true, status: "leaving" });
    const team = buildReplacedTeam("C", [
        oldChat,
        buildReplacedChat("C", "TeamLeader", 2, { isTeamLeader: true }),
        buildReplacedChat("C", "Planner", 1),
        buildReplacedChat("C", "PlanAuditor", 1),
    ]);
    const parentTeam = buildReplacedTeam("P", [
        buildReplacedChat("P", "Director", 1),
        buildReplacedChat("P", "Read-Find-orchestrator", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "C TeamLeader 2", parentTeam, [], []), ["C PlanAuditor 1", "C Planner 1", "P Director 1"]);
}
test("test_listReplacedNoticeChats_team_leader_replaced_in_child_team_notifies_helpers_and_parent_director", assertTeamLeaderReplacedInChildTeamNotifiesHelpersAndParentDirector);

function assertLeavingStartingNewAndIdleChatsAreLeftOut() {
    // Scenario: a TeamLeader is replaced. Leaving, starting, idle and new chats exist. Step: list. Check only the working Planner.
    const oldChat = buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true, status: "leaving" });
    const team = buildReplacedTeam("T", [
        oldChat,
        buildReplacedChat("T", "TeamLeader", 2, { isTeamLeader: true }),
        buildReplacedChat("T", "Planner", 1),
        buildReplacedChat("T", "Planner", 2, { status: "leaving" }),
        buildReplacedChat("T", "Planner", 3, { status: "starting" }),
        buildReplacedChat("T", "PlanAuditor", 1, { needsRoleText: true }),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T TeamLeader 2", undefined, [], []), ["T Planner 1"]);
}
test("test_listReplacedNoticeChats_leaves_out_leaving_starting_new_and_idle_chats", assertLeavingStartingNewAndIdleChatsAreLeftOut);
