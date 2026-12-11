import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildReplacedChat, buildReplacedTeam } from "./teamTestHelpers.ts";

// function assertChatNameJoinsTeamJobAndNumber() {
//     // Build a chat for team "T", job "Planner", number 2.
//     const chat = buildReplacedChat("T", "Planner", 2);
//     // Check that the chat name is the team name, the job and the number with spaces.
//     assert.equal(chat.chatName, "T Planner 2");
// }
// test("test_buildReplacedChat_joins_team_job_and_number_into_chat_name", assertChatNameJoinsTeamJobAndNumber);

// function assertChatKeepsJobAndNumber() {
//     // Build a chat for job "Planner" and number 2.
//     const chat = buildReplacedChat("T", "Planner", 2);
//     // Check that the job and the number are in their own fields.
//     assert.equal(chat.job, "Planner");
//     assert.equal(chat.chatNumber, 2);
// }
// test("test_buildReplacedChat_keeps_job_and_number_fields", assertChatKeepsJobAndNumber);

// function assertChatIsActiveAndHasWorkedByDefault() {
//     // Build a chat with no extra fields.
//     const chat = buildReplacedChat("T", "Planner", 1);
//     // Check that the chat is active.
//     assert.equal(chat.status, "active");
//     // Check that the chat does not need its role text.
//     assert.equal(chat.needsRoleText, false);
// }
// test("test_buildReplacedChat_is_active_and_has_worked_by_default", assertChatIsActiveAndHasWorkedByDefault);

// function assertExtraFieldsReplaceDefaults() {
//     // Build a chat with the status leaving and needsRoleText true.
//     const chat = buildReplacedChat("T", "Planner", 1, { status: "leaving", needsRoleText: true });
//     // Check that both extra fields replace the defaults.
//     assert.equal(chat.status, "leaving");
//     assert.equal(chat.needsRoleText, true);
// }
// test("test_buildReplacedChat_extra_fields_replace_defaults", assertExtraFieldsReplaceDefaults);

// function assertExtraFieldsAddTeamLeaderFlag() {
//     // Build a chat with the extra field isTeamLeader.
//     const chat = buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true });
//     // Check that the flag is on the chat.
//     assert.equal(chat.isTeamLeader, true);
// }
// test("test_buildReplacedChat_extra_fields_add_team_leader_flag", assertExtraFieldsAddTeamLeaderFlag);

// function assertChatHasNoTeamLeaderFlagByDefault() {
//     // Build a chat with no extra fields.
//     const chat = buildReplacedChat("T", "Planner", 1);
//     // Check that the flag is not set.
//     assert.equal(chat.isTeamLeader, undefined);
// }
// test("test_buildReplacedChat_has_no_team_leader_flag_by_default", assertChatHasNoTeamLeaderFlagByDefault);

// function assertTeamHasGivenNameAndWorkDirectory() {
//     // Build a team named "T" with no chats.
//     const team = buildReplacedTeam("T", []);
//     // Check the team name and the work folder.
//     assert.equal(team.teamName, "T");
//     assert.equal(team.workDirectory, "/w");
// }
// test("test_buildReplacedTeam_has_given_name_and_work_directory", assertTeamHasGivenNameAndWorkDirectory);

// function assertTeamHoldsGivenChatsInOrder() {
//     // Build two chats and put them in a team.
//     const firstChat = buildReplacedChat("T", "Director", 1);
//     const secondChat = buildReplacedChat("T", "Planner", 1);
//     const team = buildReplacedTeam("T", [firstChat, secondChat]);
//     // Check that the team holds both chats in the same order.
//     assert.deepEqual(team.chats, [firstChat, secondChat]);
// }
// test("test_buildReplacedTeam_holds_given_chats_in_order", assertTeamHoldsGivenChatsInOrder);
