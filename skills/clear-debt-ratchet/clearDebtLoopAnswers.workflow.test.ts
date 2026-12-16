// The answer of a program comes from its answer file, not from the runner.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { createSplitAnswers } from "./clearDebtLoopAnswers.workflowTestHelpers.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createSketchLap } from "./sketchLoop.workflowTestHelpers.ts";

test("test_loop_takes_the_answer_from_the_file", async () => {
    const run = await executeLoopWorkflow(createSplitAnswers());
    // the runner gets the failure fields only
    // assert.deepEqual(Object.keys(run.optionsByLabel["program:startSketchLap"].schema!.properties), ["hasProgramFailed", "programError"]);
    assert.deepEqual(Object.keys(run.optionsByLabel["program:start"].schema!.properties), ["hasProgramFailed", "programError"]);
    assert.ok(run.calls.includes("split:/a.ts"), run.calls.join(" "));
});

test("test_new_launch_does_not_take_an_old_answer", async () => {
    const oldAnswers = { "/repo/.claude_hooks/clear-debt-ratchet/answers/1.workflow.js": createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP) };
    // const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_STOP_NO_DEBT_REMOVED)] }, oldAnswers);
    // assert.equal(run.report.stopBlock, SketchBlock.B_STOP_NO_DEBT_REMOVED);
    const run = await executeLoopWorkflow({ "program:startSketchLap": [createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP, { debtCounts: { fresh: 1 } })] }, oldAnswers);
    assert.deepEqual(run.report.debtCounts, { fresh: 1 });
    // assert.equal(run.calls[0], "program:clearAnswers");
    // assert.ok(run.promptsByLabel["program:clearAnswers"].includes(`bun "/skill/removeProgramAnswers.ts"`));
    assert.equal(run.calls[0], "program:start");
    // assert.ok(run.promptsByLabel["program:start"].includes(`bun "/skill/removeProgramAnswers.ts"`));
    assert.ok(run.promptsByLabel["program:start"].includes(`bun --cwd='/repo' "/skill/removeProgramAnswers.ts"`));
});

// Turned off: the sketch report has no "left for you" count and no "files with debt" count.
// test("test_report_holds_the_left_for_you_count_and_path", async () => {
//     const run = await executeLoopWorkflow(createSplitAnswers());
//     assert.equal(run.report.leftForYouCount, 5);
//     assert.equal(run.report.leftForYouPath, "/repo/.claude_hooks/clear-debt-ratchet/leftForYou.txt");
// });

// test("test_report_holds_the_files_with_debt_count_and_the_debt_log_path", async () => {
//     const run = await executeLoopWorkflow(createSplitAnswers());
//     assert.equal(run.report.filesWithDebtCount, 4);
//     assert.equal(run.report.debtLogPath, "/logs/repo.json");
// });
