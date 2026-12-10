import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildReplacedChat, buildReplacedTeam, listReplacedNoticeChatNames } from "./teamTestHelpers.ts";

function assertLeadingDirectorReplacedNotifiesHelpers() {
    // Scenario: a Director that leads the team is replaced. Step: list. Check both helpers are in the list.
    const oldChat = buildReplacedChat("T", "Director", 1, { isTeamLeader: true, status: "leaving" });
    const team = buildReplacedTeam("T", [
        oldChat,
        buildReplacedChat("T", "Director", 2, { isTeamLeader: true }),
        buildReplacedChat("T", "Planner", 1),
        buildReplacedChat("T", "PlanAuditor", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T Director 2", undefined, [], []), ["T PlanAuditor 1", "T Planner 1"]);
}
test("test_listReplacedNoticeChats_director_that_leads_directly_replaced_notifies_helpers", assertLeadingDirectorReplacedNotifiesHelpers);

function assertLeadingDirectorReplacedNotifiesChildTeamLeader() {
    // Scenario: a leading Director is replaced. Live child "C" has TeamLeader and Planner. Step: list. Check its TeamLeader only.
    const oldChat = buildReplacedChat("T", "Director", 1, { isTeamLeader: true, status: "leaving" });
    const team = buildReplacedTeam("T", [
        oldChat,
        buildReplacedChat("T", "Director", 2, { isTeamLeader: true }),
        buildReplacedChat("T", "Planner", 1),
        buildReplacedChat("T", "PlanAuditor", 1),
    ]);
    const childTeam = buildReplacedTeam("C", [
        buildReplacedChat("C", "TeamLeader", 1, { isTeamLeader: true }),
        buildReplacedChat("C", "Planner", 1),
    ]);
    assert.deepEqual(listReplacedNoticeChatNames(team, oldChat, "T Director 2", undefined, [childTeam], ["C"]), ["C TeamLeader 1", "T PlanAuditor 1", "T Planner 1"]);
}
test("test_listReplacedNoticeChats_director_that_leads_directly_replaced_notifies_child_team_leader", assertLeadingDirectorReplacedNotifiesChildTeamLeader);

function listChatNamesWhenDirectorReplaced(liveSessionNames: string[]): string[] {
    const oldChat = buildReplacedChat("T", "Director", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        oldChat,
        buildReplacedChat("T", "Director", 2),
        buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true }),
        buildReplacedChat("T", "Read-Find-orchestrator", 1),
        buildReplacedChat("T", "Planner", 1),
    ]);
    const childTeam = buildReplacedTeam("C", [
        buildReplacedChat("C", "TeamLeader", 1, { isTeamLeader: true }),
        buildReplacedChat("C", "Planner", 1),
    ]);
    return listReplacedNoticeChatNames(team, oldChat, "T Director 2", undefined, [childTeam], liveSessionNames);
}

function assertDirectorReplacedNotifiesReadFindAndTeamLeaders() {
    // Scenario: a non-leading Director is replaced. Child team is live. Step: list. Check both TeamLeaders and Read-Find, no Planners.
    const chatNames = listChatNamesWhenDirectorReplaced(["C"]);
    assert.deepEqual(chatNames, ["C TeamLeader 1", "T Read-Find-orchestrator 1", "T TeamLeader 1"]);
}
test("test_listReplacedNoticeChats_director_replaced_notifies_read_find_and_team_leaders", assertDirectorReplacedNotifiesReadFindAndTeamLeaders);

function assertDirectorReplacedLeavesOutTeamLeaderOfChildTeamThatIsNotLive() {
    // Scenario: a non-leading Director is replaced. Child "C" is not live. Step: list. Check "C TeamLeader 1" is absent.
    const chatNames = listChatNamesWhenDirectorReplaced([]);
    assert.ok(!chatNames.includes("C TeamLeader 1"));
}
test("test_listReplacedNoticeChats_director_replaced_leaves_out_team_leader_of_child_team_that_is_not_live", assertDirectorReplacedLeavesOutTeamLeaderOfChildTeamThatIsNotLive);
