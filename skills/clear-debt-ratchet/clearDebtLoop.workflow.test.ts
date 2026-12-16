// What the loop workflow starts for each box of the sketch.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { assertNamelessEntryStillReachesTheRenameRun, createEndAnswers, listEndCalls } from "./clearDebtLoop.workflowTestHelpers.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createSketchLap, listStartCalls } from "./sketchLoop.workflowTestHelpers.ts";

test("test_split_runs_the_program_then_an_agent_for_each_left_file", async () => {
    const answers = createEndAnswers(createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/a.ts", "/b.ts"], maxFileLines: 150 }));
    // the program cut /a.ts and left /b.ts
    answers["program:splitLongFiles"] = [{ newFiles: ["/aPart2.ts"], leftFiles: ["/b.ts"] }];
    const run = await executeLoopWorkflow(answers);
    assert.deepEqual(run.calls, [...listStartCalls(), "program:splitLongFiles", "split:/b.ts", ...listEndCalls()]);
    // the program gets the limit and the files of the lap
    assert.ok(run.promptsByLabel["program:splitLongFiles"].includes(`splitLongFiles.ts" 150 '["/a.ts","/b.ts"]'`));
});

test("test_the_run_start_comes_before_the_first_lap_and_runs_one_time", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createSketchLap(SketchBlock.B_FIX_OTHER_DEBT)));
    // assert.deepEqual(run.calls.slice(0, 3), listStartCalls());
    assert.deepEqual(run.calls.slice(0, 1), listStartCalls());
    const runStartCalls: string[] = [];
    // for (const call of run.calls) {
    for (const call of run.programs) {
        // const isRunStartCall = call === "program:recordTypeBaseline";
        const isRunStartCall = call === "recordTypeBaseline";
        if (isRunStartCall)
            runStartCalls.push(call);
    }
    assert.equal(runStartCalls.length, 1);
});

test("test_pool_never_passes_max_helpers", async () => {
    const files = ["/a", "/b", "/c", "/d", "/e"];
    const answers = createEndAnswers(createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: files, maxFileLines: 150 }));
    answers["program:splitLongFiles"] = [{ newFiles: [], leftFiles: files }];
    const run = await executeLoopWorkflow(answers, {}, 2);
    assert.equal(run.maxInFlight, 2);
});

test("test_rename_picks_names_before_the_rename_run", async () => {
    const answers = createEndAnswers(createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/a.ts", functionName: "alpha" }, { path: "/b.ts", functionName: "beta" }] }));
    // answers["name:alpha"] = [{ newName: "getAlpha" }];
    // answers["name:beta"] = [{ newName: "getBeta" }];
    answers["names:/a.ts"] = [{ names: [{ path: "/a.ts", functionName: "alpha", newName: "getAlpha" }] }];
    answers["names:/b.ts"] = [{ names: [{ path: "/b.ts", functionName: "beta", newName: "getBeta" }] }];
    answers["rename-run"] = [{ failedRenames: [], leftLines: [] }];
    const run = await executeLoopWorkflow(answers);
    // assert.deepEqual(run.calls, [...listStartCalls(), "name:alpha", "name:beta", "rename-run", ...listEndCalls()]);
    assert.deepEqual(run.calls, [...listStartCalls(), "names:/a.ts", "names:/b.ts", "rename-run", ...listEndCalls()]);
    // answers["name-picks"] = [{ picks: [{ path: "/b.ts", functionName: "beta", newName: "getBeta" }, { path: "/a.ts", functionName: "alpha", newName: "getAlpha" }] }];
    // assert.deepEqual(run.calls, [...listStartCalls(), "name-picks", "rename-run", ...listEndCalls()]);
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

test("test_failed_renames_are_in_the_report_and_the_loop_goes_on", async () => {
    const renames: { path: string; functionName: string }[] = [];
    for (const functionName of ["a", "b", "c", "d", "e"])
        renames.push({ path: `/${functionName}.ts`, functionName });
    const answers = createEndAnswers(createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames }));
    // for (const entry of renames)
    //     answers[`name:${entry.functionName}`] = [{ newName: `get_${entry.functionName}` }];
    // const picks = [];
    for (const entry of renames)
        // answers[`name:${entry.functionName}`] = [{ newName: `get_${entry.functionName}` }];
        answers[`names:${entry.path}`] = [{ names: [{ path: entry.path, functionName: entry.functionName, newName: `get_${entry.functionName}` }] }];
    // for (const entry of renames)
    //     picks.push({ path: entry.path, functionName: entry.functionName, newName: `get_${entry.functionName}` });
    // answers["name-picks"] = [{ picks }];
    const failedRenames = [{ path: "/b.ts", functionName: "b", error: "one" }, { path: "/d.ts", functionName: "d", error: "two" }];
    answers["rename-run"] = [{ failedRenames, leftLines: [] }];
    const run = await executeLoopWorkflow(answers);
    // no program records a failed rename now: the next scan finds the debt again
    assert.deepEqual(run.calls.slice(run.calls.indexOf("rename-run")), ["rename-run", ...listEndCalls()]);
    assert.deepEqual(run.report.failedRenames, failedRenames);
});

test("test_program_runners_use_sonnet_with_low_effort", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createSketchLap(SketchBlock.B_FIX_OTHER_DEBT)));
    const { model, effort } = run.optionsByLabel["program:startSketchLap"];
    assert.deepEqual({ model, effort }, { model: "sonnet", effort: "low" });
});

test("test_a_value_helper_with_no_report_is_in_the_report", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createSketchLap(SketchBlock.B_CONVERT_GLOBAL_VARIABLES, { valueScriptPath: "/v.js" })), { "/v.js": { sourcesWithoutReport: ["/a.ts"], leftForYouLines: [] } });
    assert.deepEqual(run.calls, [...listStartCalls(), "workflow:/v.js", ...listEndCalls()]);
    assert.deepEqual(run.report.filesWithoutReport, ["/a.ts"]);
});

test("test_a_fix_helper_with_no_report_is_in_the_report", async () => {
    const run = await executeLoopWorkflow(createEndAnswers(createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { fixScriptPath: "/f.js" })), { "/f.js": { filesWithoutReport: ["/b.ts"], leftForYouLines: [] } });
    assert.deepEqual(run.calls, [...listStartCalls(), "workflow:/f.js", ...listEndCalls()]);
    assert.deepEqual(run.report.filesWithoutReport, ["/b.ts"]);
});

// Turned off: the sketch has no check step after a fix box.
// test("test_fix_without_script_still_checks", async () => {
//     const run = await executeLoopWorkflow(createEndAnswers(createLap("fix")));
//     assert.deepEqual(run.calls, ["program:clearAnswers", "program:recordTypeBaseline", "program:startLap", ...listEndCalls()]);
// });

// Obsolete: the report holds the count of the lines, not the lines. clearDebtLoopAnswers.workflow.test.ts checks the count.
// async function assertLeftForYouLinesOfEveryLapAreKept(): Promise<void> {
//     const answers = createEndAnswers(createLap("fix", { leftForYou: ["left for you: one"] }));
//     answers["program:startLap"] = [createLap("fix", { leftForYou: ["left for you: one"] }), createLap("done", { leftForYou: ["left for you: two"] })];
//     const run = await executeLoopWorkflow(answers);
//     assert.deepEqual(run.report.leftForYou, ["left for you: one", "left for you: two"]);
// }
// test("test_left_for_you_lines_of_every_lap_are_kept", assertLeftForYouLinesOfEveryLapAreKept);
