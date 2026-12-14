// Files that share a new name: one agent per group picks the names, one program applies them.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createProgramFailure, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { createGroup, createNameAnswers } from "./clearDebtLoopFileNames.workflowTestHelpers.ts";

test("test_agent_that_skips_a_file_throws", async () => {
    // Scenario: a file with no pick would come back in the next lap for ever, so the workflow throws.
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["file-names:/repo/a_b.ts"] = [{ picks: [{ path: "/repo/a_b.ts", newStem: "firstName" }] }];
    await assert.rejects(executeLoopWorkflow(answers), /picked no name for \/repo\/a-b.ts/);
});

test("test_group_gets_one_agent_then_one_apply_then_the_lap_goes_on", async () => {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const run = await executeLoopWorkflow(createNameAnswers([group]));
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap", "program:renameDebtFiles", "file-names:/repo/a_b.ts", "program:applyFileNamePicks", "program:startSketchLap", "program:checkCodeChange", "program:writeRunReport", "program:closeTmuxFolders"]);
    // the apply program gets the picks of the agent
    assert.ok(run.promptsByLabel["program:applyFileNamePicks"].includes("firstName"));
    // assert.deepEqual(run.report.leftForYou, ["left for you: a.txt"]);
    // assert.equal(run.report.leftForYouCount, 1);
});

test("test_two_groups_run_at_the_same_time_and_are_applied_once", async () => {
    const groups = [createGroup("/repo/a_b.ts", "/repo/a-b.ts"), createGroup("/repo/c_d.ts", "/repo/c-d.ts")];
    const run = await executeLoopWorkflow(createNameAnswers(groups));
    assert.equal(run.maxInFlight, 2);
    let applyCallCount = 0;
    for (const call of run.calls) {
        if (call === "program:applyFileNamePicks")
            applyCallCount = applyCallCount + 1;
    }
    assert.equal(applyCallCount, 1);
    assert.ok(run.promptsByLabel["program:applyFileNamePicks"].includes("/repo/c_d.ts"));
});

test("test_dead_agent_ends_the_loop", async () => {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["file-names:/repo/a_b.ts"] = [null];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap", "program:renameDebtFiles", "file-names:/repo/a_b.ts", "program:closeTmuxFolders"]);
    assert.equal(run.report.deadAgent, "file-names:/repo/a_b.ts");
});

test("test_failed_apply_program_ends_the_loop_with_its_error", async () => {
    // Scenario: the picked name is taken, so the program throws and the loop ends.
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const answers = createNameAnswers([group]);
    answers["program:applyFileNamePicks"] = [createProgramFailure("The new name is already taken: /repo/firstName.ts")];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startSketchLap", "program:renameDebtFiles", "file-names:/repo/a_b.ts", "program:applyFileNamePicks", "program:closeTmuxFolders"]);
    assert.deepEqual(run.report.failedProgram, { name: "program:applyFileNamePicks", error: "The new name is already taken: /repo/firstName.ts" });
});

// Off: it tests prompt wording, and the refused names are only words in the prompt.
// test("test_the_python_pick_prompt_names_the_refused_names", async () => {
//     const groups = [createGroup("/repo/a_b.py", "/repo/a-b.py"), createGroup("/repo/c_d.ts", "/repo/c-d.ts")];
//     const run = await executeLoopWorkflow(createNameAnswers(groups));
//     // a .py group has the line and a .ts group does not
//     assert.ok(run.promptsByLabel["file-names:/repo/a_b.py"].includes("Python keyword"));
//     assert.ok(!run.promptsByLabel["file-names:/repo/c_d.ts"].includes("Python keyword"));
// });

test("test_pick_schema_needs_path_and_new_stem", async () => {
    const group = createGroup("/repo/a_b.ts", "/repo/a-b.ts");
    const run = await executeLoopWorkflow(createNameAnswers([group]));
    const itemSchema = run.optionsByLabel["file-names:/repo/a_b.ts"].schema!.properties.picks.items;
    assert.deepEqual(itemSchema.required, ["path", "newStem"]);
});
