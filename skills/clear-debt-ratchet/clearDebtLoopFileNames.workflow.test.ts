// Files that share a new name: one agent per group picks the names, one program applies them.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap, createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

interface FileNameGroup {
    newPaths: string[];
    listedPaths: string[];
}

function createGroup(firstPath: string, secondPath: string): FileNameGroup {
    return { newPaths: ["/repo/shared.ts"], listedPaths: [firstPath, secondPath] };
}

function createPicks(group: FileNameGroup): Record<string, unknown> {
    return { picks: [{ path: group.listedPaths[0], newStem: "firstName" }, { path: group.listedPaths[1], newStem: "secondName" }] };
}

function createNameAnswers(groups: FileNameGroup[]): Record<string, unknown[]> {
    const answers: Record<string, unknown[]> = { "program:startLap": [createLap("nameFiles", { fileNameGroups: groups }), createLap("done")], "program:applyFileNamePicks": [{ leftForYouCount: 1 }], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    for (const group of groups)
        answers[`file-names:${group.listedPaths[0]}`] = [createPicks(group)];
    return answers;
}

function countCalls(calls: string[], label: string): number {
    let callCount = 0;
    for (const call of calls) {
        if (call === label)
            callCount = callCount + 1;
    }
    return callCount;
}

async function assertAgentThatSkipsAFileThrows(): Promise<void> {
    // Scenario: a file with no pick would come back in the next lap for ever, so the workflow throws.
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["file-names:/repo/a_b.ts"] = [{ picks: [{ path: "/repo/a_b.ts", newStem: "firstName" }] }];
    await assert.rejects(executeLoopWorkflow(answers), /picked no name for \/repo\/a-b.ts/);
}
test("test_agent_that_skips_a_file_throws", assertAgentThatSkipsAFileThrows);

async function assertGroupGetsOneAgentThenOneApplyThenTheLapGoesOn(): Promise<void> {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const run = await executeLoopWorkflow(createNameAnswers([group]));
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "file-names:/repo/a_b.ts", "program:applyFileNamePicks", "program:startLap", "test-run", "program:checkLapLast"]);
    // the apply program gets the picks of the agent
    assert.ok(run.promptsByLabel["program:applyFileNamePicks"].includes("firstName"));
    // assert.deepEqual(run.report.leftForYou, ["left for you: a.txt"]);
    assert.equal(run.report.leftForYouCount, 1);
}
test("test_group_gets_one_agent_then_one_apply_then_the_lap_goes_on", assertGroupGetsOneAgentThenOneApplyThenTheLapGoesOn);

async function assertTwoGroupsRunAtTheSameTimeAndAreAppliedOnce(): Promise<void> {
    const groups = [createGroup("/repo/a_b.ts", "/repo/a-b.ts"), createGroup("/repo/c_d.ts", "/repo/c-d.ts")];
    const run = await executeLoopWorkflow(createNameAnswers(groups));
    assert.equal(run.maxInFlight, 2);
    assert.equal(countCalls(run.calls, "program:applyFileNamePicks"), 1);
    assert.ok(run.promptsByLabel["program:applyFileNamePicks"].includes("/repo/c_d.ts"));
}
test("test_two_groups_run_at_the_same_time_and_are_applied_once", assertTwoGroupsRunAtTheSameTimeAndAreAppliedOnce);

async function assertDeadAgentEndsTheLoop(): Promise<void> {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["file-names:/repo/a_b.ts"] = [null];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "file-names:/repo/a_b.ts"]);
    assert.equal(run.report.deadAgent, "file-names:/repo/a_b.ts");
}
test("test_dead_agent_ends_the_loop", assertDeadAgentEndsTheLoop);

async function assertFailedApplyProgramEndsTheLoopWithItsError(): Promise<void> {
    // Scenario: the agent picked a name that is taken. The program throws, so the loop ends and shows the error.
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["program:applyFileNamePicks"] = [createProgramFailure("The new name is already taken: /repo/firstName.ts")];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "file-names:/repo/a_b.ts", "program:applyFileNamePicks"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:applyFileNamePicks", error: "The new name is already taken: /repo/firstName.ts" });
}
test("test_failed_apply_program_ends_the_loop_with_its_error", assertFailedApplyProgramEndsTheLoopWithItsError);

async function assertPickSchemaNeedsPathAndNewStem(): Promise<void> {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const run = await executeLoopWorkflow(createNameAnswers([group]));
    const itemSchema = run.optionsByLabel["file-names:/repo/a_b.ts"].schema!.properties.picks.items;
    assert.deepEqual(itemSchema.required, ["path", "newStem"]);
}
test("test_pick_schema_needs_path_and_new_stem", assertPickSchemaNeedsPathAndNewStem);
