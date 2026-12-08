import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Team } from "./teamFile.ts";
import { countLiveJobTeams, findDirectorChatOfJobTeam, findTeamLeader, markDirectorAsTeamLeader } from "./teamChats.ts";
import { buildLeaderTeam, buildSampleTeam } from "./teamTestHelpers.ts";

function test_findTeamLeader_returns_the_chat_marked_as_team_leader() {
    // Scenario: the Director is the team leader.  Step: find the team leader. Check the chat name.
    assert.equal(findTeamLeader(buildLeaderTeam())!.chatName, "T Director 1");
}
test("test_findTeamLeader_returns_the_chat_marked_as_team_leader", test_findTeamLeader_returns_the_chat_marked_as_team_leader);

function test_findTeamLeader_returns_undefined_without_a_marked_chat() {
    // Scenario: no chat is marked.  Step: find the team leader in the sample team. Check for undefined.
    assert.equal(findTeamLeader(buildSampleTeam()), undefined);
}
test("test_findTeamLeader_returns_undefined_without_a_marked_chat", test_findTeamLeader_returns_undefined_without_a_marked_chat);

function test_findTeamLeader_skips_a_leaving_team_leader() {
    // Scenario: the team leader chat is leaving and its new chat is active.  Step: mark the old chat leaving. Add a marked new chat. Check the new chat.
    const team = buildLeaderTeam();
    team.chats[0].status = "leaving";
    team.chats.push({ job: "Director", chatNumber: 2, chatName: "T Director 2", pane: "%4", model: "fable", status: "active" as const, isTeamLeader: true });
    assert.equal(findTeamLeader(team)!.chatName, "T Director 2");
}
test("test_findTeamLeader_skips_a_leaving_team_leader", test_findTeamLeader_skips_a_leaving_team_leader);

function test_markDirectorAsTeamLeader_marks_the_active_director() {
    // Scenario: the Director becomes the team leader.  Step: mark the director of a team. Check the field.
    const team: Team = { teamName: "T", workDirectory: "/w", chats: [{ job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "fable", status: "active" }] };
    markDirectorAsTeamLeader(team, "Director");
    assert.equal(team.chats[0].isTeamLeader, true);
}
test("test_markDirectorAsTeamLeader_marks_the_active_director", test_markDirectorAsTeamLeader_marks_the_active_director);

function test_markDirectorAsTeamLeader_throws_when_the_team_has_a_team_leader() {
    // Scenario: the team has a team leader already.  Step: mark the director again. Check the message.
    function markDirectorOfLeaderTeam() {
        markDirectorAsTeamLeader(buildLeaderTeam(), "Director");
    }
    assert.throws(markDirectorOfLeaderTeam, /the team already has a team leader/);
}
test("test_markDirectorAsTeamLeader_throws_when_the_team_has_a_team_leader", test_markDirectorAsTeamLeader_throws_when_the_team_has_a_team_leader);

function test_countLiveJobTeams_counts_own_team_with_team_leader_and_live_child_teams() {
    // Scenario: the team has a team leader and two child teams, one with a live session.  Step: count. Check 2.
    const childTeams = [{ ...buildSampleTeam(), teamName: "T jobB" }, { ...buildSampleTeam(), teamName: "T jobC" }];
    assert.equal(countLiveJobTeams(buildLeaderTeam(), childTeams, ["T", "T jobB"]), 2);
}
test("test_countLiveJobTeams_counts_own_team_with_team_leader_and_live_child_teams", test_countLiveJobTeams_counts_own_team_with_team_leader_and_live_child_teams);

function test_countLiveJobTeams_does_not_count_own_team_without_team_leader() {
    // Scenario: no job runs in the own session.  Step: count with no child teams. Check 0.
    assert.equal(countLiveJobTeams(buildSampleTeam(), [], ["feature X"]), 0);
}
test("test_countLiveJobTeams_does_not_count_own_team_without_team_leader", test_countLiveJobTeams_does_not_count_own_team_without_team_leader);

function test_findDirectorChatOfJobTeam_undefined_when_team_has_no_team_leader() {
    // Scenario: the team has no team leader.  Step: find the Director chat for the sample team. Check for undefined.
    assert.equal(findDirectorChatOfJobTeam(buildSampleTeam(), undefined, "TeamLeader", "Director", "planner"), undefined);
}
test("test_findDirectorChatOfJobTeam_undefined_when_team_has_no_team_leader", test_findDirectorChatOfJobTeam_undefined_when_team_has_no_team_leader);

function test_findDirectorChatOfJobTeam_undefined_when_the_director_leads_the_team() {
    // Scenario: the Director is the team leader, so no other Director exists.  Step: find the Director chat. Check for undefined.
    const team: Team = { teamName: "T", workDirectory: "/w", chats: [{ job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "fable", status: "active", isTeamLeader: true }] };
    assert.equal(findDirectorChatOfJobTeam(team, undefined, "TeamLeader", "Director", "Planner"), undefined);
}
test("test_findDirectorChatOfJobTeam_undefined_when_the_director_leads_the_team", test_findDirectorChatOfJobTeam_undefined_when_the_director_leads_the_team);

function test_findDirectorChatOfJobTeam_undefined_when_the_director_is_replaced() {
    // Scenario: the old Director is leaving and the new Director is starting.  Step: find the Director chat for the swapped job Director. Check for undefined.
    const team: Team = {
        teamName: "T",
        workDirectory: "/w",
        chats: [
            { job: "TeamLeader", chatNumber: 1, chatName: "T TeamLeader 1", pane: "%1", model: "sonnet", status: "active", isTeamLeader: true },
            { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%2", model: "fable", status: "leaving" },
            { job: "Director", chatNumber: 2, chatName: "T Director 2", pane: "", model: "fable", status: "starting" },
        ],
    };
    assert.equal(findDirectorChatOfJobTeam(team, undefined, "TeamLeader", "Director", "Director"), undefined);
}
test("test_findDirectorChatOfJobTeam_undefined_when_the_director_is_replaced", test_findDirectorChatOfJobTeam_undefined_when_the_director_is_replaced);

function test_findDirectorChatOfJobTeam_returns_active_director_of_own_team() {
    // Scenario: the team has a team leader, an active Director and no parent team.  Step: find the Director chat for swapped job Planner. Check the own Director chat.
    const team: Team = {
        teamName: "T",
        workDirectory: "/w",
        chats: [
            { job: "TeamLeader", chatNumber: 1, chatName: "T TeamLeader 1", pane: "%1", model: "sonnet", status: "active", isTeamLeader: true },
            { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%2", model: "fable", status: "active" },
        ],
    };
    assert.equal(findDirectorChatOfJobTeam(team, undefined, "TeamLeader", "Director", "Planner"), team.chats[1]);
}
test("test_findDirectorChatOfJobTeam_returns_active_director_of_own_team", test_findDirectorChatOfJobTeam_returns_active_director_of_own_team);

function test_findDirectorChatOfJobTeam_returns_active_director_of_parent_team() {
    // Scenario: the team has a team leader and no Director. The parent team has an active Director.  Step: find the Director chat. Check the parent Director chat.
    const team: Team = {
        teamName: "T jobB",
        workDirectory: "/w",
        parentTeam: "T",
        chats: [{ job: "TeamLeader", chatNumber: 1, chatName: "T jobB TeamLeader 1", pane: "%1", model: "sonnet", status: "active", isTeamLeader: true }],
    };
    const parentTeam: Team = {
        teamName: "T",
        workDirectory: "/w",
        chats: [{ job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%2", model: "fable", status: "active" }],
    };
    assert.equal(findDirectorChatOfJobTeam(team, parentTeam, "TeamLeader", "Director", "Planner"), parentTeam.chats[0]);
}
test("test_findDirectorChatOfJobTeam_returns_active_director_of_parent_team", test_findDirectorChatOfJobTeam_returns_active_director_of_parent_team);

function test_findDirectorChatOfJobTeam_throws_when_no_active_director() {
    // Scenario: the team has a team leader and no Director anywhere.  Step: find the Director chat for swapped job Planner. Check it throws.
    const team: Team = {
        teamName: "T",
        workDirectory: "/w",
        chats: [{ job: "TeamLeader", chatNumber: 1, chatName: "T TeamLeader 1", pane: "%1", model: "sonnet", status: "active", isTeamLeader: true }],
    };
    function findDirectorChatOfTeamWithoutDirector() {
        findDirectorChatOfJobTeam(team, undefined, "TeamLeader", "Director", "Planner");
    }
    assert.throws(findDirectorChatOfTeamWithoutDirector);
}
test("test_findDirectorChatOfJobTeam_throws_when_no_active_director", test_findDirectorChatOfJobTeam_throws_when_no_active_director);
