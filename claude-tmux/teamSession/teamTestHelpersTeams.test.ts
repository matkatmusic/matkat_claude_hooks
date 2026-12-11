import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLeaderTeam, buildSampleTeam, buildTeamInMiddleOfSwap } from "./teamTestHelpers.ts";

// function assertLeaderTeamIsNamedT() {
//     // Build the leader team.
//     const team = buildLeaderTeam();
//     // Check the team name and the work folder.
//     assert.equal(team.teamName, "T");
//     assert.equal(team.workDirectory, "/w");
// }
// test("test_buildLeaderTeam_is_named_T_with_work_directory", assertLeaderTeamIsNamedT);

// function assertLeaderTeamHasThreeChatsInOrder() {
//     // Build the leader team.
//     const team = buildLeaderTeam();
//     // Make the list of chat names.
//     const chatNames: string[] = [];
//     for (const chat of team.chats)
//         chatNames.push(chat.chatName);
//     // Check that the three chats come in this order.
//     assert.deepEqual(chatNames, ["T Director 1", "T Planner 1", "T Planner 2"]);
// }
// test("test_buildLeaderTeam_has_three_chats_in_order", assertLeaderTeamHasThreeChatsInOrder);

// function assertOnlyTheDirectorLeadsTheLeaderTeam() {
//     // Build the leader team.
//     const team = buildLeaderTeam();
//     // Make the list of chat names with the team leader flag.
//     const leaderChatNames: string[] = [];
//     for (const chat of team.chats) {
//         if (chat.isTeamLeader === true)
//             leaderChatNames.push(chat.chatName);
//     }
//     // Check that only the Director has the flag.
//     assert.deepEqual(leaderChatNames, ["T Director 1"]);
// }
// test("test_buildLeaderTeam_has_only_the_director_as_team_leader", assertOnlyTheDirectorLeadsTheLeaderTeam);

// function assertLeaderTeamFirstPlannerIsLeaving() {
//     // Build the leader team.
//     const team = buildLeaderTeam();
//     // Check that Planner 1 is leaving and Planner 2 is active.
//     assert.equal(team.chats[1].status, "leaving");
//     assert.equal(team.chats[2].status, "active");
// }
// test("test_buildLeaderTeam_has_leaving_first_planner_and_active_second_planner", assertLeaderTeamFirstPlannerIsLeaving);

// function assertSampleTeamHasOneActivePlanner() {
//     // Build the sample team.
//     const team = buildSampleTeam();
//     // Check that it has one chat, an active planner.
//     assert.equal(team.chats.length, 1);
//     assert.equal(team.chats[0].status, "active");
// }
// test("test_buildSampleTeam_has_one_active_planner", assertSampleTeamHasOneActivePlanner);

// function assertTeamInMiddleOfSwapHasLeavingAndStartingPlanner() {
//     // Build the team in the middle of a swap.
//     const team = buildTeamInMiddleOfSwap();
//     // Check that planner 1 is leaving and planner 2 is starting.
//     assert.equal(team.chats[0].status, "leaving");
//     assert.equal(team.chats[1].status, "starting");
// }
// test("test_buildTeamInMiddleOfSwap_has_leaving_and_starting_planner", assertTeamInMiddleOfSwapHasLeavingAndStartingPlanner);

// function assertSampleTeamIsNewObjectEachCall() {
//     // Build the sample team twice and remove the chats of the first one.
//     const firstTeam = buildSampleTeam();
//     const secondTeam = buildSampleTeam();
//     firstTeam.chats.pop();
//     // Check that the second team still has its chat.
//     assert.equal(secondTeam.chats.length, 1);
// }
// test("test_buildSampleTeam_gives_a_new_object_each_call", assertSampleTeamIsNewObjectEachCall);
