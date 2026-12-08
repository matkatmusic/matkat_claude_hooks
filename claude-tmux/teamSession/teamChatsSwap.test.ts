import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Team } from "./teamFile.ts";
import { findPlanAuditorToWaitFor, listChatsInSwap } from "./teamChats.ts";
import { buildSampleTeam } from "./teamTestHelpers.ts";

function test_listChatsInSwap_empty_when_all_chats_are_active() {
    // Scenario: no chat swap is in progress.  Step: list the chats in a swap for the sample team. Check for an empty list.
    assert.deepEqual(listChatsInSwap(buildSampleTeam()), []);
}
test("test_listChatsInSwap_empty_when_all_chats_are_active", test_listChatsInSwap_empty_when_all_chats_are_active);

function test_listChatsInSwap_returns_leaving_and_starting_chats() {
    // Scenario: the team has an active, a leaving and a starting chat.  Step: list the chats in a swap. Check the leaving and starting chats, in team order.
    const team: Team = {
        teamName: "T",
        workDirectory: "/w",
        chats: [
            { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "fable", status: "active" },
            { job: "Planner", chatNumber: 1, chatName: "T Planner 1", pane: "%2", model: "sonnet", status: "leaving" },
            { job: "Planner", chatNumber: 2, chatName: "T Planner 2", pane: "", model: "sonnet", status: "starting" },
        ],
    };
    const chatNamesInSwap: string[] = [];
    for (const chat of listChatsInSwap(team))
        chatNamesInSwap.push(chat.chatName);
    assert.deepEqual(chatNamesInSwap, ["T Planner 1", "T Planner 2"]);
}
test("test_listChatsInSwap_returns_leaving_and_starting_chats", test_listChatsInSwap_returns_leaving_and_starting_chats);

function test_findPlanAuditorToWaitFor_gives_the_active_plan_auditor() {
    // Scenario: the team has an active TeamLeader, Planner and PlanAuditor.  Step: ask for the plan auditor to wait for. Check the PlanAuditor chat.
    const team: Team = {
        teamName: "J",
        workDirectory: "/w",
        chats: [
            { job: "TeamLeader", chatNumber: 1, chatName: "J TeamLeader 1", pane: "%1", model: "fable", status: "active" },
            { job: "Planner", chatNumber: 1, chatName: "J Planner 1", pane: "%2", model: "sonnet", status: "active" },
            { job: "PlanAuditor", chatNumber: 1, chatName: "J PlanAuditor 1", pane: "%3", model: "sonnet", status: "active" },
        ],
    };
    assert.equal(findPlanAuditorToWaitFor(team, "PlanAuditor")?.chatName, "J PlanAuditor 1");
}
test("test_findPlanAuditorToWaitFor_gives_the_active_plan_auditor", test_findPlanAuditorToWaitFor_gives_the_active_plan_auditor);

function test_findPlanAuditorToWaitFor_gives_nothing_without_a_plan_auditor() {
    // Scenario: the team has only a TeamLeader and a Planner.  Step: ask for the plan auditor to wait for. Check for undefined.
    const team: Team = {
        teamName: "J",
        workDirectory: "/w",
        chats: [
            { job: "TeamLeader", chatNumber: 1, chatName: "J TeamLeader 1", pane: "%1", model: "fable", status: "active" },
            { job: "Planner", chatNumber: 1, chatName: "J Planner 1", pane: "%2", model: "sonnet", status: "active" },
        ],
    };
    assert.equal(findPlanAuditorToWaitFor(team, "PlanAuditor"), undefined);
}
test("test_findPlanAuditorToWaitFor_gives_nothing_without_a_plan_auditor", test_findPlanAuditorToWaitFor_gives_nothing_without_a_plan_auditor);

function test_findPlanAuditorToWaitFor_skips_a_plan_auditor_that_is_not_active() {
    // Scenario: the only PlanAuditor chat has status "leaving".  Step: ask for the plan auditor to wait for. Check for undefined.
    const team: Team = {
        teamName: "J",
        workDirectory: "/w",
        chats: [
            { job: "TeamLeader", chatNumber: 1, chatName: "J TeamLeader 1", pane: "%1", model: "fable", status: "active" },
            { job: "PlanAuditor", chatNumber: 1, chatName: "J PlanAuditor 1", pane: "%3", model: "sonnet", status: "leaving" },
        ],
    };
    assert.equal(findPlanAuditorToWaitFor(team, "PlanAuditor"), undefined);
}
test("test_findPlanAuditorToWaitFor_skips_a_plan_auditor_that_is_not_active", test_findPlanAuditorToWaitFor_skips_a_plan_auditor_that_is_not_active);
