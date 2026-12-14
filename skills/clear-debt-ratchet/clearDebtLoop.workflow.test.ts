// What the loop workflow starts for each action of startLap.ts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { assertNamelessEntryStillReachesTheRenameRun, createEndAnswers, listEndCalls } from "./clearDebtLoop.workflowTestHelpers.ts";

test("test_split_runs_the_program_then_an_agent_for_each_left_file", async () => {
    const answers = createEndAnswers(createLap("split", { splitFiles: ["/a.ts", "/b.ts"], maxFileLines: 150 }));
    // the program cut /a.ts and left /b.ts
    answers["program:splitLongFiles"] = [{ newFiles: ["/aPart2.ts"], leftFiles: ["/b.ts"] }];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "program:splitLongFiles", "split:/b.ts", ...listEndCalls()]);
    // the program gets the limit and the files of the lap
    assert.ok(run.promptsByLabel["program:splitLongFiles"].includes(`splitLongFiles.ts" 150 '["/a.ts","/b.ts"]'`));
});

test("test_baseline_is_recorded_before_the_first_lap_start", async () => {
    const answers = createEndAnswers(createLap("fix"));
    answers["program:recordTypeBaseline"] = [{ typeErrorsBeforeRunCount: 4 }];
    const run = await executeLoopWorkflow(answers);
    // the baseline comes after the clear step and before the first lap start, which runs eslint --fix
    assert.deepEqual(run.calls.slice(0, 3), ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap"]);
    // it runs one time only
    const baselineCalls: string[] = [];
    for (const call of run.calls) {
        const isBaselineCall = call === "program:recordTypeBaseline";
        if (isBaselineCall)
            baselineCalls.push(call);
    }
    assert.equal(baselineCalls.length, 1);
    // the report holds its count
    assert.equal(run.report.typeErrorsBeforeRunCount, 4);
});

test("test_pool_never_passes_max_helpers", async () => {
    const files = ["/a", "/b", "/c", "/d", "/e"];
    const answers = createEndAnswers(createLap("split", { splitFiles: files, maxFileLines: 150 }));
    answers["program:splitLongFiles"] = [{ newFiles: [], leftFiles: files }];
    const run = await executeLoopWorkflow(answers, {}, 2);
    assert.equal(run.maxInFlight, 2);
});

test("test_rename_picks_names_before_the_rename_run", async () => {
    const answers = createEndAnswers(createLap("rename", { renames: [{ path: "/a.ts", functionName: "alpha" }, { path: "/b.ts", functionName: "beta" }] }));
    answers["name:alpha"] = [{ newName: "getAlpha" }];
    answers["name:beta"] = [{ newName: "getBeta" }];
    answers["rename-run"] = [{ failedRenames: [] }];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "name:alpha", "name:beta", "rename-run", ...listEndCalls()]);
    // the run agent gets the picked names in the order of the entries
    const prompt = run.promptsByLabel["rename-run"];
    assert.ok(prompt.includes("'alpha' 'getAlpha'"));
    assert.ok(prompt.indexOf("'alpha' 'getAlpha'") < prompt.indexOf("'beta' 'getBeta'"));
});

test("test_dead_name_pick_still_reaches_the_rename_run", async () => {
    await assertNamelessEntryStillReachesTheRenameRun(null);
});
test("test_throwing_name_pick_still_reaches_the_rename_run", async () => {
    await assertNamelessEntryStillReachesTheRenameRun(new Error("the agent call threw"));
});

test("test_failed_renames_are_in_the_report_and_the_check_still_runs", async () => {
    const renames: { path: string; functionName: string }[] = [];
    for (const functionName of ["a", "b", "c", "d", "e"])
        renames.push({ path: `/${functionName}.ts`, functionName });
    const answers = createEndAnswers(createLap("rename", { renames }));
    for (const entry of renames)
        answers[`name:${entry.functionName}`] = [{ newName: `get_${entry.functionName}` }];
    const failedRenames = [{ path: "/b.ts", functionName: "b", error: "one" }, { path: "/d.ts", functionName: "d", error: "two" }];
    answers["rename-run"] = [{ failedRenames }];
    answers["program:failedRenames"] = [{ recordedCount: 2 }];
    const run = await executeLoopWorkflow(answers);
    // assert.deepEqual(run.calls.slice(run.calls.indexOf("rename-run")), ["rename-run", "program:failedRenames", ...listEndCalls()]);
    // no program records a failed rename now: the next scan finds the debt again
    assert.deepEqual(run.calls.slice(run.calls.indexOf("rename-run")), ["rename-run", ...listEndCalls()]);
    assert.deepEqual(run.report.failedRenames, failedRenames);
});

test("test_program_runners_use_sonnet_with_low_effort", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createLap("fix")));
    const { model, effort } = run.optionsByLabel["program:startLap"];
    assert.deepEqual({ model, effort }, { model: "sonnet", effort: "low" });
});

test("test_values_runs_the_value_workflow_then_checks", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createLap("values", { valueScriptPath: "/v.js" })), { "/v.js": { sourcesWithoutReport: ["/a.ts"], leftForYouLines: [] } });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "workflow:/v.js", ...listEndCalls()]);
    assert.deepEqual(run.report.filesWithoutReport, ["/a.ts"]);
});

test("test_fix_runs_the_fix_workflow_then_checks", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createLap("fix", { fixScriptPath: "/f.js" })), { "/f.js": { filesWithoutReport: ["/b.ts"], leftForYouLines: [] } });
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", "workflow:/f.js", ...listEndCalls()]);
    assert.deepEqual(run.report.filesWithoutReport, ["/b.ts"]);
});

test("test_fix_without_script_still_checks", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createLap("fix")));
    assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", ...listEndCalls()]);
});

// Obsolete: the report holds the count of the lines, not the lines. clearDebtLoopAnswers.workflow.test.ts checks the count.
// async function assertLeftForYouLinesOfEveryLapAreKept(): Promise<void> {
//     const answers = createEndAnswers(createLap("fix", { leftForYou: ["left for you: one"] }));
//     answers["program:startLap"] = [createLap("fix", { leftForYou: ["left for you: one"] }), createLap("done", { leftForYou: ["left for you: two"] })];
//     const run = await executeLoopWorkflow(answers);
//     assert.deepEqual(run.report.leftForYou, ["left for you: one", "left for you: two"]);
// }
// test("test_left_for_you_lines_of_every_lap_are_kept", assertLeftForYouLinesOfEveryLapAreKept);
